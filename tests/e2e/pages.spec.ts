// Shell pages: the 404 route and /credits.
//
// A wrong URL is still a page of this app — the header, the footer and the way
// back all have to be there — and /credits is the page SPEC §7/§8 legally depend
// on: the provider ledger rendered from content/providers.json plus the generator's
// third-party notices, which tools/notices.mjs copies into the build.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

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

  test('/credits/ links the Walzer notices and the file is actually served', async ({ page }) => {
    await page.goto('/credits/');

    const link = page.locator('a[href="/notices/walzer-THIRD_PARTY_NOTICES.txt"]');
    await expect(link).toBeVisible();
    await expect(link).toContainText('Walzer third-party notices');

    // Copied into the build by tools/notices.mjs: a link to a file the build
    // never produced is the failure this asserts against.
    const response = await page.request.get('/notices/walzer-THIRD_PARTY_NOTICES.txt');
    expect(response.status()).toBe(200);
    expect((await response.text()).length).toBeGreaterThan(0);
  });
});
