// The player (SPEC §11, ADR-009): one <audio> element, a disc that only moves
// while audio actually plays, a scrubber that seeks, and playback that survives a
// ClientRouter navigation.
//
// These are the four things that were verified with a throwaway harness in /tmp
// and nowhere else: `data-playing="true"` while the disc stood still, a pause
// that left the disc spinning, a scrubber whose Range request the preview server
// answered with a plain 200 (so seeking silently did nothing), and a navigation
// that dropped the audio element.
//
// The queue expectations are *derived from the shipped /queue.json* through the
// same `stepQueue`/`buildSessionQueue` the player uses (B26). Hard-coding a slug
// or "`sad` has four tracks" is what let these tests pass with `ensureQueue`
// stubbed to [] and break the moment a track was added: nothing in them depended
// on the manifest actually being read.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { AUDIO_ORIGIN, BASE_URL, DIST, PLAYER_TRACK, catalog } from './support.ts';
import {
  buildSessionQueue,
  stepQueue,
  type QueueItem,
  type QueueManifest,
} from '../../portal/src/scripts/queue-core.ts';

const AUDIO = '[data-player-audio]';
const PLAY = '[data-now-playing] button[data-play]';
const SCRUB = '[data-scrub]';
const ERROR_COPY = "This song didn't load. Check your connection, then tap Play.";

const audioState = (page: import('@playwright/test').Page) =>
  page.locator(AUDIO).evaluate((element) => {
    const audio = element as HTMLAudioElement;
    return {
      paused: audio.paused,
      currentTime: audio.currentTime,
      duration: audio.duration,
      src: audio.getAttribute('src') ?? '',
      slug: (audio as HTMLElement).dataset.slug ?? '',
      marker: (audio as HTMLElement).dataset.e2eMarker ?? '',
    };
  });

/** The track the element holds, read from its dataset: the one value that moves
 *  the instant a step is applied, so it can be polled instead of slept on. */
const audioSlug = (page: import('@playwright/test').Page) =>
  page.locator(AUDIO).evaluate((element) => (element as HTMLElement).dataset.slug ?? '');

const discState = (page: import('@playwright/test').Page) =>
  page.locator('.disc').evaluate((element) => getComputedStyle(element).animationPlayState);

/** The queue the built site ships. */
function distQueue(): QueueManifest {
  return JSON.parse(readFileSync(`${DIST}/queue.json`, 'utf8')) as QueueManifest;
}

/** The order a session rooted at `slug` would walk. */
const session = (slug: string): QueueItem[] => buildSessionQueue(distQueue(), slug);

/** The expected successor/predecessor of `slug`, or a refusal to be quiet. */
function requireStep(slug: string, direction: 1 | -1 = 1): QueueItem {
  const next = stepQueue(session(slug), slug, direction);
  if (!next || next.slug === slug) {
    throw new Error(`/queue.json has no ${direction === 1 ? 'successor' : 'predecessor'} for ${slug}`);
  }
  return next;
}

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
    const expectedDuration = catalog().find((track) => track.slug === PLAYER_TRACK)?.durationSec ?? 0;
    expect(expectedDuration).toBeGreaterThan(0);
    await expect.poll(async () => (await audioState(page)).duration).toBeCloseTo(expectedDuration, 0);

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

  test('Next on a track page plays the queue’s next track and the page follows', async ({
    page,
  }) => {
    // The bug this pins: the stage is rendered for the page's own track, so
    // pressing Next left the OLD sleeve, title and scrubber on screen with the
    // new song only in the mini-player. Two different tracks on one page, and
    // neither the URL nor the canonical matched what was playing.
    //
    // Both the slug and the audio URL come from the shipped manifest (B26): a
    // player that never fetched /queue.json cannot satisfy this.
    const expected = requireStep(PLAYER_TRACK);
    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');

    await page.locator('.transport [data-player-next]').click();

    // The page navigates away from the track we started on, to the track the
    // manifest says comes next...
    await expect(page).toHaveURL(new RegExp(`/track/${expected.slug}/$`));
    await expect(page.locator('[data-now-playing]')).toHaveAttribute('data-slug', expected.slug);
    await expect(page.locator('h1')).not.toBeEmpty();
    // ...and the audio, the disc and the scrubber all agree with that track.
    const after = await audioState(page);
    expect(after.slug).toBe(expected.slug);
    expect(after.src).toBe(expected.audio);
    expect(after.paused).toBe(false);
    await expect.poll(async () => (await audioState(page)).currentTime).toBeGreaterThan(after.currentTime + 0.1);
    await expect(page.locator('[data-scrub-total]')).not.toHaveText('0:00');

    // A page that IS the player does not also show the mini-player for the same
    // track (it would cover the transport it duplicates).
    await expect(page.locator('[data-mini]')).toBeHidden();
  });

  test('Prev on a track page plays the queue’s previous track and the page follows', async ({
    page,
  }) => {
    // The other half of the transport, and the one nothing tested: a Prev that
    // only rewound the audio would leave the same stale stage Next used to leave.
    const expected = requireStep(PLAYER_TRACK, -1);
    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');

    await page.locator('.transport [data-player-prev]').click();

    await expect(page).toHaveURL(new RegExp(`/track/${expected.slug}/$`));
    await expect(page.locator('[data-now-playing]')).toHaveAttribute('data-slug', expected.slug);
    const after = await audioState(page);
    expect(after.slug).toBe(expected.slug);
    expect(after.src).toBe(expected.audio);
    expect(after.paused).toBe(false);
  });

  test('a track that ends hands over to the next one and the page follows', async ({ page }) => {
    const expected = requireStep(PLAYER_TRACK);
    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');

    // Jump to just before the end instead of playing a whole track.
    await page.locator(AUDIO).evaluate((element) => {
      const audio = element as HTMLAudioElement;
      audio.currentTime = Math.max(0, audio.duration - 0.25);
    });

    // `ended` advances the queue, and the track page must follow that too.
    await expect(page).toHaveURL(new RegExp(`/track/${expected.slug}/$`), { timeout: 15_000 });
    await expect(page.locator('[data-now-playing]')).toHaveAttribute('data-slug', expected.slug);
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await expect.poll(async () => (await audioState(page)).src).toBe(expected.audio);
  });

  test('two Next taps before the manifest arrives advance twice and never pause', async ({
    page,
  }) => {
    // B9. `step` used to snapshot the current track *before* awaiting the
    // manifest, so two taps resolved the same successor: the second re-selected a
    // track that was already loading, `selectOrToggle` saw `audio.paused` and
    // paused the song it had just started. Each call also started its own
    // /queue.json request, because nothing memoised the promise.
    const requests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/queue.json') requests.push(request.url());
    });
    // Hold the manifest open so both taps land while it is still in flight.
    await page.route('**/queue.json', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    });

    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');

    const start = await audioSlug(page);
    expect(start).toBe(PLAYER_TRACK);
    const first = requireStep(start);
    const second = stepQueue(session(start), first.slug, 1);
    expect(second, 'the manifest has no second successor for this fixture').toBeTruthy();
    const target = second as QueueItem;

    await page.locator('.transport [data-player-next]').click();
    await page.locator('.transport [data-player-next]').click();

    // Both presses resolve against the same manifest, in order: the second reads
    // the track the first selected. Landing back on `first` - and pausing it - is
    // the old behaviour.
    await expect.poll(async () => audioSlug(page), { timeout: 20_000 }).toBe(target.slug);
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await expect.poll(async () => (await audioState(page)).paused).toBe(false);
    expect(requests, 'the manifest was fetched once per visit, not once per press').toHaveLength(1);
  });

  test('tapping a card from another mood re-roots the session', async ({ page }) => {
    // B10, seen from the reader's side: the order was built once and kept, so
    // tapping a focus card while a chill song played changed the song but not the
    // session, and "next" went back to chill. The mood chip in the mini-player was
    // the only hint.
    const manifest = distQueue();
    const chill = manifest.tracks.filter((item) => item.mood === 'chill');
    const focus = manifest.tracks.filter((item) => item.mood === 'focus');
    test.skip(chill.length === 0 || focus.length === 0, 'needs a chill and a focus track');

    await page.goto('/mood/chill/');
    await page.locator('.grid button[data-play]').first().click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    // The manifest arrives on the first tap; the chill session is rooted by now.
    await expect(page.locator('[data-mini]')).toBeVisible();

    // A soft navigation through the mood chips: ClientRouter keeps the <audio>
    // element (ADR-009), so the session survives into the focus page.
    await page.locator('nav.chips[aria-label="Moods"] a[href="/mood/focus/"]').click();
    await expect(page).toHaveURL(/\/mood\/focus\/$/);

    await page.locator('.grid button[data-play]').first().click();
    const tapped = await audioSlug(page);
    expect(manifest.tracks.find((item) => item.slug === tapped)?.mood).toBe('focus');

    const expected = requireStep(tapped);
    await page.locator('[data-player-next]').first().click();
    await expect.poll(async () => audioSlug(page)).toBe(expected.slug);
    // The successor belongs to the tapped mood, not to the mood that was playing
    // before the tap.
    expect(expected.mood).toBe('focus');
    expect(manifest.tracks.find((item) => item.slug === expected.slug)?.mood).toBe('focus');
  });

  test('a mood page plays its own tracks out and then leaves the category', async ({ page }) => {
    // The reported bug: the queue was the page's own cards, so a mood page looped
    // its five tracks forever. Every expected value here is derived from the
    // shipped manifest (B26), so a mood gaining or losing a track does not need
    // this test edited, and a player that ignores /queue.json cannot pass it.
    const manifest = distQueue();
    const mood = 'sad';
    const roots = manifest.tracks.filter((item) => item.mood === mood);
    test.skip(roots.length < 2, `needs at least two playable ${mood} tracks`);
    test.skip(manifest.moods.length < 2, 'needs a second mood to hand over to');

    await page.goto(`/mood/${mood}/`);
    await page.locator('.grid button[data-play]').first().click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await expect(page.locator('[data-mini]')).toBeVisible();

    const start = await audioSlug(page);
    expect(start).not.toBe('');
    const queue = buildSessionQueue(manifest, start);

    // Walk to the end of the mood block and one track past it: enough to see the
    // mood run out, the handover, and the interlude that follows it.
    const expected: QueueItem[] = [];
    let slug = start;
    for (let index = 0; index <= roots.length; index++) {
      const next = stepQueue(queue, slug, 1);
      if (!next) break;
      expected.push(next);
      slug = next.slug;
    }
    expect(expected.length).toBeGreaterThan(roots.length);

    for (const item of expected) {
      await page.locator('[data-player-next]').first().click();
      // Polling the element instead of sleeping 350 ms: the sleep was both too
      // short on a slow runner and a lie on a fast one.
      await expect
        .poll(async () => audioSlug(page), { message: `Next never reached ${item.slug}` })
        .toBe(item.slug);
      await expect(page.locator('[data-mini-mood]')).toHaveText(item.mood.toUpperCase());
      // The interlude is labelled, so a cross-mood track is never a mystery.
      await expect(page.locator('[data-mini-note]')).toHaveText(item.suggestion ? 'suggested' : '');
    }

    // Every track of the mood played exactly once, in the manifest's order...
    const played = [start, ...expected.map((item) => item.slug)];
    const moodSlugs = played.filter(
      (entry) => manifest.tracks.find((track) => track.slug === entry)?.mood === mood,
    );
    expect(moodSlugs.sort()).toEqual(roots.map((item) => item.slug).sort());
    // ...nothing repeated inside the walk...
    expect(new Set(played).size).toBe(played.length);
    // ...and the block ended by moving to another mood, not back to the top of
    // the same category.
    expect(expected.some((item) => item.mood !== mood)).toBe(true);
  });

  test('when the manifest cannot be fetched, Next walks the page’s own cards', async ({ page }) => {
    // ADR-022's documented fallback: no manifest is a real state (offline, a
    // proxy answering HTML, a 404). Next and Prev must then behave exactly as
    // they did before the session queue existed, not sit silent.
    await page.route('**/queue.json', (route) => route.abort());
    await page.goto('/mood/sad/');
    const cards = page.locator('.grid button[data-play]');
    await cards.first().click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await expect(page.locator('[data-mini]')).toBeVisible();

    const first = await audioSlug(page);
    const second = await cards.nth(1).getAttribute('data-slug');
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);

    await page.locator('[data-player-next]').first().click();
    await expect.poll(async () => audioSlug(page)).toBe(second);
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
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

    const card = page.locator('.rail-grid li.sleeve-card button[data-play]').first();
    await card.click();
    await expect(alert).toHaveText(ERROR_COPY);
    await expect(alert).toBeVisible();
    // The sleeve must not claim to be playing when nothing is.
    await expect(page.locator('html')).not.toHaveAttribute('data-playing', 'true');
    await expect(card).toHaveAttribute('aria-pressed', 'false');

    // B11: a media error is sticky on the element, so the retry has to re-arm the
    // source. With the network back, the same Play tap must load and play instead
    // of staying dead for ever.
    await page.unroute('**/audio/*.mp3');
    await card.click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await expect.poll(async () => (await audioState(page)).paused).toBe(false);
    await expect(alert).toHaveText('');
  });

  test('with /queue.json aborted, Next/Prev fallback follows page cards, not the hero duplicate', async ({
    page,
  }) => {
    await page.route('**/queue.json', (route) => route.abort());
    await page.goto('/');
    const cards = await page
      .locator('.rail-grid li.sleeve-card button[data-play]')
      .evaluateAll((buttons) => buttons.map((button) => (button as HTMLElement).dataset.slug ?? ''));
    const featured = catalog().find((track) => track.kind === 'walzer')?.slug ?? '';
    const featuredIndex = cards.indexOf(featured);
    expect(featuredIndex, 'featured track must have a card in the rails').toBeGreaterThanOrEqual(0);
    expect(featuredIndex, 'fixture needs a next page card after the featured one').toBeLessThan(cards.length - 1);
    const nextCard = cards[featuredIndex + 1];
    expect(nextCard).toBeTruthy();
    expect(nextCard).not.toBe(cards[0]);

    // Hero play works and its Next follows the featured card's place in page order.
    await page.locator('[data-hero-play] button[data-play]').click();
    await expect.poll(() => audioSlug(page)).toBe(featured);
    await page.locator('[data-mini] [data-player-next]').click();
    await expect.poll(() => audioSlug(page)).toBe(nextCard);

    // The featured card itself obeys the same page-card order (no cross-mood jump
    // back to the first card in the DOM).
    await page.locator(`.rail-grid li.sleeve-card button[data-play][data-slug="${cards[0]}"]`).click();
    await expect.poll(() => audioSlug(page)).toBe(cards[0]);
    await page.locator(`.rail-grid li.sleeve-card button[data-play][data-slug="${featured}"]`).click();
    await expect.poll(() => audioSlug(page)).toBe(featured);
    await page.locator('[data-mini] [data-player-next]').click();
    await expect.poll(() => audioSlug(page)).toBe(nextCard);
  });

  test('opening another track page while a track plays leaves that page’s URL alone', async ({
    page,
  }) => {
    // The nit: the stage follows playback, so a reader who navigated to track B
    // while track A played was immediately rewritten to /track/A/ - the page they
    // had just asked for disappeared. Following playback is for tracks the player
    // itself moved to, not for the page the reader chose.
    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await expect.poll(async () => (await audioState(page)).currentTime).toBeGreaterThan(0.2);

    const related = page.locator('.rail .sleeve-link').first();
    const href = await related.getAttribute('href');
    expect(href).toBeTruthy();
    const other = (href ?? '').replace(/^\/track\//, '').replace(/\/$/, '');
    expect(other).not.toBe(PLAYER_TRACK);
    await related.click();

    await expect(page).toHaveURL(new RegExp(`/track/${other}/$`));
    // Playback keeps going, in the mini-player: the page and the audio are
    // allowed to disagree when the reader navigated on purpose.
    await expect(page.locator('[data-mini]')).toBeVisible();
    await expect.poll(async () => (await audioState(page)).slug).toBe(PLAYER_TRACK);
    // A rewrite would land within a frame or two; this is the absence of one.
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(new RegExp(`/track/${other}/$`));
    await expect(page.locator('[data-now-playing]')).toHaveAttribute('data-slug', other);
    await expect.poll(async () => (await audioState(page)).paused).toBe(false);
  });

  test('audio survives a ClientRouter navigation to / and keeps playing', async ({ page }) => {
    await page.goto(`/track/${PLAYER_TRACK}/`);
    const html = page.locator('html');
    await page.locator(PLAY).click();
    await expect(html).toHaveAttribute('data-playing', 'true');
    await expect
      .poll(async () => (await audioState(page)).currentTime, { message: 'audio never advanced' })
      .toBeGreaterThan(0.3);

    // A marker on the element itself: if ClientRouter replaced the <audio>, the
    // new element has no marker even when the page still claims to be playing.
    await page.locator(AUDIO).evaluate((element) => {
      (element as HTMLElement).dataset.e2eMarker = 'kept';
    });
    const before = await audioState(page);

    await page.locator('header a.brand').click();
    await expect(page).toHaveURL(BASE_URL + '/');
    await expect(page.locator('h1.display')).toContainText('Free music for your mood.');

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

  test('the CSS fullscreen fallback survives a soft navigation and closes on one tap', async ({
    page,
  }) => {
    // B13. ADR-010's iPhone path: there is no element fullscreen, so the class on
    // <html> *is* the mode. Astro re-stamps <html>'s attributes from the incoming
    // document on a soft navigation and dropped `is-fullscreen`; the state still
    // said fullscreen, the chrome came back on screen, and Close re-entered
    // instead of exiting - so the reader had to tap it twice.
    await page.addInitScript(() => {
      Object.defineProperty(Document.prototype, 'fullscreenEnabled', {
        configurable: true,
        get: () => false,
      });
    });
    const expected = requireStep(PLAYER_TRACK);

    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await page.locator('.transport [data-player-fullscreen]').click();
    await expect(page.locator('html')).toHaveClass(/is-fullscreen/);
    // The Close button only exists inside the fullscreen stage, so this is also
    // the assertion that the CSS mode is doing something.
    await expect(page.locator('.stage-close')).toBeVisible();

    // The mix of "fullscreen" and "soft navigation" the review found: Next moves
    // to another track page while the class is the mode.
    await page.locator('.transport [data-player-next]').click();
    await expect(page).toHaveURL(new RegExp(`/track/${expected.slug}/$`));
    await expect(page.locator('html')).toHaveClass(/is-fullscreen/);
    await expect(page.locator('.stage-close')).toBeVisible();

    // One tap, and it leaves: the exit is derived from state, not from the class.
    await page.locator('.stage-close').click();
    await expect(page.locator('html')).not.toHaveClass(/is-fullscreen/);
    await expect(page.locator('.stage-close')).toHaveAttribute('aria-pressed', 'false');
  });

  test('Next then Play while /queue.json is delayed keeps the current track playing', async ({
    page,
  }) => {
    // B9's retry: `step` snapshotted the idle state before awaiting the manifest
    // on a first visit. Tapping Play while that fetch was pending started the
    // page's track, then the stale step resolved to the top of the queue (or,
    // when the page track was first, re-selected it and paused it). The tap must
    // win, and the memoised request must still be the only fetch.
    const requests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/queue.json') requests.push(request.url());
    });
    // Hold the manifest at a gate the test opens, instead of a fixed sleep:
    // under load a timed delay can elapse before Play is clicked, so the test
    // would stop exercising the in-flight window it is named for.
    let releaseManifest!: () => void;
    const manifestGate = new Promise<void>((resolve) => {
      releaseManifest = resolve;
    });
    await page.route('**/queue.json', async (route) => {
      await manifestGate;
      await route.continue();
    });

    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator('.transport [data-player-next]').click();
    await page.locator(PLAY).click();
    releaseManifest();

    await expect.poll(async () => audioSlug(page), { timeout: 20_000 }).toBe(PLAYER_TRACK);
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await expect.poll(async () => (await audioState(page)).paused).toBe(false);
    expect(requests, 'Next and Play shared the one manifest request').toHaveLength(1);
  });

  test('a card tap during an in-flight Next wins over the stale step', async ({ page }) => {
    // The other half of B9: a card tap runs outside the serialise chain, so the
    // in-flight Next must not replace the tapped track with the successor of its
    // pre-tap snapshot (or re-select and pause a track the tap already started).
    // A gated route, not a sleep: the manifest cannot resolve before the tap is
    // dispatched, so the race is actually exercised on a slow runner too.
    let releaseManifest!: () => void;
    const manifestGate = new Promise<void>((resolve) => {
      releaseManifest = resolve;
    });
    await page.route('**/queue.json', async (route) => {
      await manifestGate;
      await route.continue();
    });

    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');

    const card = page.locator('.rail button[data-play]').first();
    const tapped = await card.getAttribute('data-slug');
    expect(tapped).toBeTruthy();
    expect(tapped).not.toBe(PLAYER_TRACK);

    await page.locator('.transport [data-player-next]').click();
    await card.click();
    releaseManifest();

    await expect.poll(async () => audioSlug(page), { timeout: 20_000 }).toBe(tapped);
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await expect.poll(async () => (await audioState(page)).paused).toBe(false);
  });

  test('pausing from the mini-player on another track page leaves the URL alone', async ({
    page,
  }) => {
    // B2: the mini-player toggle handler set followPlayback = true, so tapping
    // Pause while reading another track's page rewrote the URL to the playing
    // track. Pausing changes no track, so the page must stay where the reader is.
    await page.goto(`/track/${PLAYER_TRACK}/`);
    await page.locator(PLAY).click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await expect.poll(async () => (await audioState(page)).paused).toBe(false);

    const related = page.locator('.rail .sleeve-link').first();
    const href = await related.getAttribute('href');
    expect(href).toBeTruthy();
    const other = (href ?? '').replace(/^\/track\//, '').replace(/\/$/, '');
    expect(other).not.toBe(PLAYER_TRACK);
    await related.click();
    await expect(page).toHaveURL(new RegExp(`/track/${other}/$`));
    await expect(page.locator('[data-mini]')).toBeVisible();
    await expect.poll(async () => (await audioState(page)).slug).toBe(PLAYER_TRACK);

    await page.locator('[data-mini] [data-player-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'false');
    await expect.poll(async () => (await audioState(page)).paused).toBe(true);
    // A rewrite would land within a frame or two; this is the absence of one.
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(new RegExp(`/track/${other}/$`));
    await expect(page.locator('[data-now-playing]')).toHaveAttribute('data-slug', other);
  });

  test('CSS fullscreen fallback isolates siblings, moves focus to Close and restores it on exit', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Document.prototype, 'fullscreenEnabled', {
        configurable: true,
        get: () => false,
      });
    });
    await page.goto(`/track/${PLAYER_TRACK}/`);
    await expect(page.locator('.stage-close')).toBeHidden();
    const trigger = page.locator('.transport [data-player-fullscreen]');
    await trigger.focus();
    await trigger.click();
    await expect(page.locator('html')).toHaveClass(/is-fullscreen/);
    await expect(page.locator('.stage-close')).toBeVisible();
    await expect(page.locator('.stage-close')).toBeFocused();

    const isolation = await page.evaluate(() => {
      const header = document.querySelector('header.site-header');
      const related = document.querySelector('main > section.rail');
      const nowPlaying = document.querySelector('[data-now-playing]');
      const close = document.querySelector('.stage-close') as HTMLElement | null;
      return {
        headerInert: Boolean(header?.hasAttribute('inert')),
        relatedInert: Boolean(related?.hasAttribute('inert')),
        nowPlayingInert: Boolean(nowPlaying?.hasAttribute('inert')),
        closeInert: Boolean(close?.closest('[inert]')),
        headerDisplay: header ? getComputedStyle(header).display : '',
      };
    });
    expect(isolation.headerInert, 'header must leave the a11y tree/tab order').toBe(true);
    expect(isolation.relatedInert, 'related rail must be inert').toBe(true);
    expect(isolation.nowPlayingInert, 'now-playing stays interactive').toBe(false);
    expect(isolation.closeInert, 'Close stays focusable').toBe(false);
    expect(isolation.headerDisplay).toBe('none');

    // The fullscreen column aligns with the stage, not the viewport width.
    const column = await page.evaluate(() => {
      const stage = document.querySelector('.stage')?.getBoundingClientRect();
      const scrubber = document.querySelector('.scrubber-row')?.getBoundingClientRect();
      const title = document.querySelector('h1.track-title')?.getBoundingClientRect();
      return {
        stageLeft: stage?.left ?? 0,
        stageWidth: stage?.width ?? 0,
        scrubberLeft: scrubber?.left ?? 0,
        scrubberWidth: scrubber?.width ?? 0,
        titleLeft: title?.left ?? 0,
        innerWidth: window.innerWidth,
      };
    });
    expect(column.stageWidth).toBeLessThanOrEqual(Math.min(column.innerWidth * 0.95, 570));
    expect(Math.abs(column.scrubberLeft - column.stageLeft)).toBeLessThan(2);
    expect(Math.abs(column.scrubberWidth - column.stageWidth)).toBeLessThan(2);
    expect(Math.abs(column.titleLeft - column.stageLeft)).toBeLessThan(2);
    expect(column.stageLeft).toBeGreaterThan(0);

    await page.locator('.stage-close').click();
    await expect(page.locator('html')).not.toHaveClass(/is-fullscreen/);
    await expect(page.locator('.stage-close')).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll('[data-fullscreen-inert]')].length,
      ),
      'exiting removes every inert mark',
    ).toBe(0);
  });

  test('the CSS fullscreen class does not leak onto a non-player page', async ({ page }) => {
    // B13's regression: re-applying is-fullscreen from state on every page hid
    // the header/footer/mini-player on home, mood and trust pages with no Close
    // control to escape. Fullscreen chrome is only valid where the stage exists.
    await page.addInitScript(() => {
      Object.defineProperty(Document.prototype, 'fullscreenEnabled', {
        configurable: true,
        get: () => false,
      });
    });

    await page.goto('/');
    await page.locator(`a[href="/track/${PLAYER_TRACK}/"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`/track/${PLAYER_TRACK}/$`));
    await page.locator(PLAY).click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await page.locator('.transport [data-player-fullscreen]').click();
    await expect(page.locator('html')).toHaveClass(/is-fullscreen/);
    await expect(page.locator('.stage-close')).toBeVisible();

    // The header is hidden by the fullscreen class, so leave by history: a soft
    // navigation back to the home page the suite entered from.
    await page.goBack();
    await expect(page).toHaveURL(BASE_URL + '/');
    await expect(page.locator('html')).not.toHaveClass(/is-fullscreen/);
    await expect(page.locator('.site-header')).toBeVisible();
    await expect(page.locator('[data-mini]')).toBeVisible();

    // Returning to the player re-stamps the class, and Close still exits in one tap.
    await page.locator(`a[href="/track/${PLAYER_TRACK}/"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`/track/${PLAYER_TRACK}/$`));
    await expect(page.locator('html')).toHaveClass(/is-fullscreen/);
    await page.locator('.stage-close').click();
    await expect(page.locator('html')).not.toHaveClass(/is-fullscreen/);
    await expect(page.locator('.stage-close')).toHaveAttribute('aria-pressed', 'false');
  });
});
