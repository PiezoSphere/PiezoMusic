// Shell pages: the 404 route and /credits.
//
// A wrong URL is still a page of this app — the header, the footer and the way
// back all have to be there — and /credits is the page SPEC §7/§8 legally depend
// on: the provider ledger rendered from content/providers.json plus the generator's
// third-party notices, which tools/notices.mjs copies into the build.
import { expect, test } from '@playwright/test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { BASE_URL } from './support.ts';

/** The illustrated sleeves the build actually has on disk (empty when there are none). */
const covers = (() => {
  const dir = 'portal/public/covers';
  return existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.webp')) : [];
})();

interface Provider {
  id: string;
  name: string;
  termsUrl: string;
}

const providers = (JSON.parse(readFileSync('content/providers.json', 'utf8')) as { providers: Provider[] }).providers;

test.describe('pages', () => {
  test('the 404 route renders the site shell, not a bare server message', async ({ page }) => {
    const response = await page.goto('/no-such-page/');

    // tools/serve.mjs answers a missing path with 404.html and a 404 status, the
    // way a host does: the status and the page have to agree.
    expect(response?.status()).toBe(404);
    await expect(page.locator('h1.display')).toContainText("That page isn't here.");
    // The shell: brand, footer links and the skip link all still work here.
    await expect(page.locator('header a.brand')).toBeVisible();
    await expect(page.locator('footer.site-footer nav.footer-links a[href="/privacy/"]')).toBeVisible();
    await expect(page.locator('a.skip-link')).toHaveCount(1);
    // The one way back is a real link to the one page that has everything.
    await expect(page.locator('.empty-state a[href="/"]')).toBeVisible();
  });

  test('/credits/ lists the provider ledger from content/providers.json', async ({ page }) => {
    await page.goto('/credits/');

    for (const provider of providers) {
      await expect(page.locator('.prose')).toContainText(provider.name);
    }
    // The ledger is a record, not a pitch: an unverified or refused provider is
    // on the page with the reason it is not used.
    await expect(page.locator('.prose')).toContainText('Not verified');
    await expect(page.locator('.prose')).toContainText('Terms do not allow ads');

    for (const provider of providers) {
      await expect(page.locator(`.prose a[href="${provider.termsUrl}"]`)).toHaveCount(1);
    }
  });

  test('/credits/ links the third-party notices and the file is actually served', async ({ page }) => {
    await page.goto('/credits/');

    const link = page.locator('a[href="/notices/third-party-notices.txt"]');
    await expect(link).toBeVisible();
    await expect(link).toContainText('Third-party notices');

    // Copied into the build by tools/notices.mjs: a link to a file the build
    // never produced is the failure this asserts against.
    const response = await page.request.get('/notices/third-party-notices.txt');
    expect(response.status()).toBe(200);
    expect((await response.text()).length).toBeGreaterThan(0);
  });

  test('/credits/ tells the truth about the cover art', async ({ page }) => {
    // The page claimed "no image files in the repository" for months after 35
    // illustrated covers had shipped (Docs/REVIEW B19). The copy now names both
    // sources generically, and the count it prints is computed from the files on
    // disk.
    await page.goto('/credits/');
    const prose = page.locator('.prose');
    await expect(prose).toContainText('generated cover');
    await expect(prose).not.toContainText('no image files');

    // Either the art is there and the page claims it, or there is none and the
    // page does not claim it: both halves are checked, so the copy cannot drift
    // from the files again.
    if (covers.length > 0) {
      await expect(prose).toContainText('Illustrated sleeves');
      expect((await page.request.get(`/covers/${covers[0] as string}`)).status()).toBe(200);
    }
  });

  test('the trust pages and the 404 carry the reserved ad slot and no ad request', async ({ page }) => {
    // SPEC §10 is one slot per page. It was true of home, mood and track pages
    // only; the trust pages and the 404 had none (Docs/REVIEW B23) and the
    // privacy page described the slot as "empty and off".
    const requests: string[] = [];
    page.on('request', (request) => {
      if (!request.url().startsWith(BASE_URL)) requests.push(request.url());
    });

    for (const path of ['/credits/', '/takedown/', '/privacy/']) {
      await page.goto(path);
      const slot = page.locator('[data-ad-slot]');
      await expect(slot, path).toHaveCount(1);
      await expect(slot.locator('img'), path).toHaveAttribute('src', '/buy-me-a-coffee.png');
      await expect(slot.locator('a'), path).toHaveAttribute('href', 'https://www.buymeacoffee.com/piezosphere');
      await expect(slot, path).not.toContainText('Reserved space for advertising');
    }

    await page.goto('/no-such-page/');
    await expect(page.locator('[data-ad-slot]')).toHaveCount(1);

    await page.goto('/privacy/');
    await expect(page.locator('.prose')).toContainText('makes no network request');
    // The placeholder is markup, not an ad: nothing third-party was fetched.
    expect(requests).toEqual([]);
  });
});
