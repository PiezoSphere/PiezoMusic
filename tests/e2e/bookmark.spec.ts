// The bookmark prompt is a one-time, non-modal nudge shown to first-time
// visitors. It may appear without stealing focus, and dismissing it is stored
// so later visits stay quiet.
import { expect, test } from '@playwright/test';

test.describe('bookmark prompt', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('shows after the delay and remembers dismissal', async ({ page }) => {
    await page.goto('/');
    const prompt = page.locator('[data-bookmark-prompt]');
    await expect(prompt).toBeHidden();
    await expect(prompt).toBeVisible({ timeout: 5000 });
    await expect(prompt).toContainText('Keep us on your bookmarks bar');
    await expect(prompt).toContainText('Ctrl+D / ⌘D');

    await prompt.locator('[data-bookmark-dismiss]').click();
    await expect(prompt).toBeHidden();

    await page.reload();
    await expect(page.locator('[data-bookmark-prompt]')).toBeHidden();
  });

  test('is localized on a locale page', async ({ page }) => {
    await page.goto('/hi/');
    const prompt = page.locator('[data-bookmark-prompt]');
    await expect(prompt).toBeVisible({ timeout: 5000 });
    await expect(prompt).toContainText('हमें बुकमार्क बार में रखें');
  });
});
