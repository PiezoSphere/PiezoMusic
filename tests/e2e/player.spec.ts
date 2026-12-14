// The player (SPEC §11, ADR-009): one <audio> element, a disc that only moves
// while audio actually plays, a scrubber that seeks, and playback that survives a
// ClientRouter navigation.
//
// These are the four things that were verified with a throwaway harness in /tmp
// and nowhere else: `data-playing="true"` while the disc stood still, a pause
// that left the disc spinning, a scrubber whose Range request the preview server
// answered with a plain 200 (so seeking silently did nothing), and a navigation
// that dropped the audio element.
import { expect, test } from '@playwright/test';
import { AUDIO_ORIGIN, PLAYER_TRACK, catalog } from './support.ts';

const AUDIO = '[data-player-audio]';
const PLAY = '[data-now-playing] button[data-play]';
const SCRUB = '[data-scrub]';

const audioState = (page: import('@playwright/test').Page) =>
  page.locator(AUDIO).evaluate((element) => {
    const audio = element as HTMLAudioElement;
    return {
      paused: audio.paused,
      currentTime: audio.currentTime,
      duration: audio.duration,
      src: audio.getAttribute('src') ?? '',
      marker: (audio as HTMLElement).dataset.e2eMarker ?? '',
    };
  });

const discState = (page: import('@playwright/test').Page) =>
  page.locator('.disc').evaluate((element) => getComputedStyle(element).animationPlayState);

test.describe('player', () => {
  test('Play starts the audio, sets data-playing and spins the disc', async ({ page }) => {
    await page.goto(`/track/${PLAYER_TRACK}/`);
    const html = page.locator('html');

    // Before any tap: nothing has been loaded and nothing moves.
    expect(await audioState(page)).toMatchObject({ paused: true, src: '' });
    await expect(html).toHaveAttribute('data-playing', 'false');
    expect(await discState(page)).toBe('paused');

    // A real audio file of the catalog duration is being served, so this is
    // playback and not just a state flag.
    await page.locator(PLAY).click();
    await expect(html).toHaveAttribute('data-playing', 'true');
    await expect
      .poll(async () => (await audioState(page)).paused, { message: 'audio did not start' })
      .toBe(false);
    await expect.poll(async () => (await audioState(page)).duration).toBeGreaterThan(0);

    // The URL is the audio origin this tree was built for, not whatever a dev
    // server happened to be serving (see PORT in support.ts).
    expect((await audioState(page)).src).toBe(`${AUDIO_ORIGIN}/${PLAYER_TRACK}.mp3`);
    expect(await discState(page)).toBe('running');
    await expect(page.locator(PLAY)).toHaveAttribute('aria-pressed', 'true');
  });

  test('pause returns the disc to paused', async ({ page }) => {
    await page.goto(`/track/${PLAYER_TRACK}/`);
    const html = page.locator('html');

    await page.locator(PLAY).click();
    await expect(html).toHaveAttribute('data-playing', 'true');

    // The same button is the transport toggle: tapping a playing track pauses it.
    await page.locator(PLAY).click();
    await expect(html).toHaveAttribute('data-playing', 'false');
    await expect.poll(async () => (await audioState(page)).paused).toBe(true);
    expect(await discState(page)).toBe('paused');
    await expect(page.locator(PLAY)).toHaveAttribute('aria-pressed', 'false');
  });

  test('seeking to 60 s moves the audio position', async ({ page }) => {
    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await expect
      .poll(async () => (await audioState(page)).paused, { message: 'audio did not start' })
      .toBe(false);

    // The scrubber's max comes from the catalog duration; the seek maths is
    // value/max × media.duration, so the fixture has to have the same length as
    // the JSON or this would land somewhere else entirely.
    await expect(page.locator(SCRUB)).toBeEnabled();
    await expect.poll(async () => (await audioState(page)).duration).toBeCloseTo(120, 0);

    await page.locator(SCRUB).evaluate((element) => {
      const input = element as HTMLInputElement;
      input.value = '60';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await expect.poll(async () => (await audioState(page)).currentTime).toBeGreaterThan(58);
    expect((await audioState(page)).currentTime).toBeLessThan(62);
    // The label follows the position, so the reader is not left with a scrubber
    // that moved and a clock that did not.
    await expect(page.locator('[data-scrub-current]')).toHaveText(/^1:0[0-9]$/);
  });

  test('Next on a track page plays the queue’s next track and the page follows it', async ({ page }) => {
    // The bug this pins: the stage is rendered for the page's own track, so
    // pressing Next left the OLD sleeve, title and scrubber on screen with the
    // new song only in the mini-player. Two different tracks on one page, and
    // neither the URL nor the canonical matched what was playing.
    //
    // The order comes from the session queue (/queue.json), not the page's DOM:
    // a track page's DOM holds only the stage plus the related rail, so walking
    // it kept the reader inside a handful of cards forever.
    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');

    await page.locator('.transport [data-player-next]').click();

    // The page navigates away from the track we started on...
    await expect(page).not.toHaveURL(new RegExp(`/track/${PLAYER_TRACK}/$`));
    const slug = await page.locator('[data-now-playing]').getAttribute('data-slug');
    expect(slug).toBeTruthy();
    await expect(page).toHaveURL(new RegExp(`/track/${slug}/$`));
    // ...and the stage, the audio and the scrubber all agree with that track.
    await expect(page.locator('h1')).not.toBeEmpty();
    const after = await audioState(page);
    expect(after.paused).toBe(false);
    expect(after.src).toContain(`${slug}.mp3`);
    await expect.poll(async () => (await audioState(page)).currentTime).toBeGreaterThan(after.currentTime + 0.1);
    await expect(page.locator('[data-scrub-total]')).not.toHaveText('0:00');

    // A page that IS the player does not also show the mini-player for the same
    // track (it would cover the transport it duplicates).
    await expect(page.locator('[data-mini]')).toBeHidden();
  });

  test('a track that ends hands over to the next one and the page follows', async ({ page }) => {
    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');

    // Jump to just before the end instead of playing a whole track.
    await page.locator(AUDIO).evaluate((element) => {
      const audio = element as HTMLAudioElement;
      audio.currentTime = Math.max(0, audio.duration - 0.25);
    });

    // `ended` advances the queue, and the track page must follow that too.
    await expect(page).not.toHaveURL(new RegExp(`/track/${PLAYER_TRACK}/$`), { timeout: 10_000 });
    const slug = await page.locator('[data-now-playing]').getAttribute('data-slug');
    expect(slug).toBeTruthy();
    await expect(page).toHaveURL(new RegExp(`/track/${slug}/$`));
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
  });

  test('a mood page plays its own tracks out and then leaves the category', async ({ page }) => {
    // The reported bug: the queue was the page's own cards, so a mood page looped
    // its five tracks forever. It must finish the mood and then move on - and
    // every fourth track it may offer one from another mood as a suggestion.
    const sad = catalog().filter((track) => track.mood === 'sad' && track.kind !== 'embed');
    test.skip(sad.length < 2, 'needs at least two tracks in the mood');

    await page.goto('/mood/sad/');
    await page.locator('.grid button[data-play]').first().click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    // The manifest arrives on the first tap; wait for it before walking the queue.
    await expect(page.locator('[data-mini]')).toBeVisible();

    const seen: { slug: string; mood: string; note: string }[] = [];
    const snap = async () =>
      seen.push(
        await page.locator(AUDIO).evaluate((element) => {
          const audio = element as HTMLAudioElement;
          return {
            slug: audio.dataset.slug ?? '',
            mood: audio.dataset.mood ?? '',
            note: document.querySelector('[data-mini-note]')?.textContent ?? '',
          };
        }),
      );
    await snap();
    for (let step = 0; step < sad.length; step++) {
      await page.locator('[data-mini] [data-player-next]').click();
      await page.waitForTimeout(350);
      await snap();
    }

    // No track repeats inside the first pass through the mood...
    expect(new Set(seen.map((item) => item.slug)).size).toBe(seen.length);
    // ...every track of the mood is played in order...
    expect(seen.slice(0, sad.length).map((item) => item.mood)).toEqual(Array(sad.length).fill('sad'));
    expect(seen.slice(0, sad.length).map((item) => item.slug).sort()).toEqual(sad.map((track) => track.slug).sort());
    // ...and the track after the last one belongs to a different mood, not back
    // to the top of the same category.
    const boundary = seen[sad.length];
    expect(boundary?.mood).not.toBe('sad');
    // The interlude is labelled, so a cross-mood track is never a mystery.
    const suggestion = seen.find((item) => item.mood !== 'sad');
    expect(suggestion?.note).toBe('suggested');
  });

  test('a failed load says so on the grid instead of doing nothing', async ({ page }) => {
    // The bug this pins: after `npm run test:e2e` the tree on disk is built for
    // the suite's audio port, so a developer serving it on 4321 got a page that
    // rendered perfectly and a Play button that silently did nothing. The stage
    // on a track page carried the message; the home grid had nowhere to put it.
    await page.route('**/audio/*.mp3', (route) => route.abort());
    await page.goto('/');
    const alert = page.locator('[data-player-alert]');
    await expect(alert).toHaveText('');

    await page.locator('button[data-play]').first().click();
    await expect(alert).toHaveText("This song didn't load. Check your connection, then tap Play.");
    await expect(alert).toBeVisible();
    // The sleeve must not claim to be playing when nothing is.
    await expect(page.locator('html')).not.toHaveAttribute('data-playing', 'true');
    await expect(page.locator('button[data-play]').first()).toHaveAttribute('aria-pressed', 'false');
  });

  test('audio survives a ClientRouter navigation to / and keeps playing', async ({ page }) => {
    await page.goto(`/track/${PLAYER_TRACK}/`);
    const html = page.locator('html');
    await page.locator(PLAY).click();
    await expect(html).toHaveAttribute('data-playing', 'true');
    await page.waitForTimeout(600);

    // A marker on the element itself: if ClientRouter replaced the <audio>, the
    // new element has no marker even when the page still claims to be playing.
    await page.locator(AUDIO).evaluate((element) => {
      (element as HTMLElement).dataset.e2eMarker = 'kept';
    });
    const before = await audioState(page);

    await page.locator('header a.brand').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('h1.display')).toContainText('Music to put on.');

    expect((await audioState(page)).marker, 'the audio element was replaced by the navigation').toBe('kept');
    await expect(html).toHaveAttribute('data-playing', 'true');
    expect((await audioState(page)).paused).toBe(false);
    // Still advancing, not merely unpaused.
    await expect
      .poll(async () => (await audioState(page)).currentTime, { message: 'playback stopped across the navigation' })
      .toBeGreaterThan(before.currentTime + 0.2);

    // And the mini-player is the way back to it.
    await expect(page.locator('[data-mini]')).toBeVisible();
    await expect(page.locator('[data-mini-title]')).toHaveText('Rain on the Coromandel');
  });
});
