// Mobile PWA install prompt: Android uses beforeinstallprompt; iOS gets the
// Share -> Add to Home Screen steps. Desktop stays quiet.
import { test, expect, devices } from '@playwright/test';

async function fireInstallPrompt(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
    };
    (window as unknown as { __installPrompted?: boolean }).__installPrompted = false;
    event.prompt = () => {
      (window as unknown as { __installPrompted?: boolean }).__installPrompted = true;
      return Promise.resolve();
    };
    event.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });
    window.dispatchEvent(event);
  });
}

const androidDevice = { ...devices['Pixel 5'] } as Record<string, unknown>;
delete androidDevice.defaultBrowserType;
const iosDevice = { ...devices['iPhone 13'] } as Record<string, unknown>;
delete iosDevice.defaultBrowserType;

test.describe('Android install prompt', () => {
  test.use(androidDevice as Parameters<typeof test.use>[0]);

  test('shows after beforeinstallprompt and installs natively', async ({ page }) => {
    await page.goto('/');
    await fireInstallPrompt(page);
    const prompt = page.locator('[data-install-prompt]');
    await expect(prompt).toBeVisible();
    await expect(page.locator('[data-install-steps]')).toBeHidden();
    await expect(page.locator('[data-install-accept]')).toBeVisible();
    await expect(page.locator('[data-bookmark-prompt]')).toBeHidden();

    await page.click('[data-install-accept]');
    await expect(prompt).toBeHidden();
    expect(await page.evaluate(() => (window as unknown as { __installPrompted?: boolean }).__installPrompted)).toBe(
      true,
    );
    // Accepting installs; it must not write a snooze that survives an uninstall.
    expect(
      await page.evaluate(() => {
        const raw = localStorage.getItem('pm');
        return raw ? ((JSON.parse(raw) as { installSnoozedAt?: number }).installSnoozedAt ?? null) : null;
      }),
    ).toBeNull();
  });

  test('Not now dismisses and snoozes the prompt', async ({ page }) => {
    await page.goto('/');
    await fireInstallPrompt(page);
    const prompt = page.locator('[data-install-prompt]');
    await expect(prompt).toBeVisible();
    await page.click('[data-install-dismiss]');
    await expect(prompt).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('pm'))).toContain('installSnoozedAt');

    await fireInstallPrompt(page);
    await page.waitForTimeout(2100);
    await expect(prompt).toBeHidden();
  });

  test('offers install again after an old install/uninstall left the legacy snooze', async ({ page }) => {
    await page.goto('/');
    // Simulate site data left behind by the previous build, which wrote this
    // field on appinstalled and kept the prompt hidden for 14 days afterwards.
    await page.evaluate(() => {
      localStorage.setItem('pm', JSON.stringify({ v: 1, installDismissedAt: Date.now() }));
      sessionStorage.clear();
    });
    await page.reload();
    await fireInstallPrompt(page);
    await expect(page.locator('[data-install-prompt]')).toBeVisible();
  });

  test('appinstalled clears a Not now snooze so an uninstall starts fresh', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('pm', JSON.stringify({ v: 1, installSnoozedAt: Date.now() }));
      window.dispatchEvent(new Event('appinstalled'));
    });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const raw = localStorage.getItem('pm');
          return raw ? ((JSON.parse(raw) as { installSnoozedAt?: number }).installSnoozedAt ?? null) : null;
        }),
      )
      .toBeNull();
  });
});

test.describe('iOS install prompt', () => {
  test.use(iosDevice as Parameters<typeof test.use>[0]);

  test('shows Add to Home Screen steps and can be dismissed', async ({ page }) => {
    await page.goto('/');
    const prompt = page.locator('[data-install-prompt]');
    await expect(prompt).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-install-text]')).toContainText('home screen');
    await expect(page.locator('[data-install-steps]')).toBeVisible();
    await expect(page.locator('[data-install-steps]')).toContainText('Add to Home Screen');
    await expect(page.locator('[data-install-accept]')).toBeHidden();

    await page.click('[data-install-dismiss]');
    await expect(prompt).toBeHidden();
    await page.reload();
    await page.waitForTimeout(2200);
    await expect(prompt).toBeHidden();
  });
});

test('install prompt stays hidden on desktop', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(2200);
  await expect(page.locator('[data-install-prompt]')).toBeHidden();
});
