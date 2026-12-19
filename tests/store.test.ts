import { describe, expect, it } from 'vitest';
import { DEFAULT_PM, PM_KEY, parsePm } from '../portal/src/scripts/store.ts';

describe('the pm record', () => {
  it('is the key the boot script and the toggle both read', () => {
    expect(PM_KEY).toBe('pm');
  });

  it('reads a valid record', () => {
    expect(parsePm('{"v":1,"theme":"dark"}')).toEqual({ v: 1, theme: 'dark' });
    expect(parsePm('{"v":1,"theme":"light"}')).toEqual({ v: 1, theme: 'light' });
  });

  it('treats a missing theme as "no choice yet"', () => {
    expect(parsePm('{"v":1}')).toEqual({ v: 1 });
  });

  it('falls back to defaults for a record from another version', () => {
    expect(parsePm('{"v":2,"theme":"dark"}')).toEqual(DEFAULT_PM);
    expect(parsePm('{"theme":"dark"}')).toEqual(DEFAULT_PM);
  });

  it('drops unknown values instead of guessing', () => {
    expect(parsePm('{"v":1,"theme":"blue"}')).toEqual({ v: 1 });
    expect(parsePm('{"v":1,"theme":"dark","best":{"x":1}}')).toEqual({ v: 1, theme: 'dark' });
  });

  it('carries the analytics opt-out, and only as a real boolean', () => {
    expect(parsePm('{"v":1,"analytics":false}')).toEqual({ v: 1, analytics: false });
    expect(parsePm('{"v":1,"theme":"dark","analytics":true}')).toEqual({ v: 1, theme: 'dark', analytics: true });
    // strings and numbers are dropped: a record that says "false" in quotes is
    // corrupt data, not an opt-out.
    for (const raw of ['{"v":1,"analytics":"false"}', '{"v":1,"analytics":0}', '{"v":1,"analytics":null}']) {
      expect(parsePm(raw), raw).toEqual({ v: 1 });
    }
  });

  it('carries the bookmark prompt dismissal, and only as a real boolean', () => {
    expect(parsePm('{"v":1,"bookmarkDismissed":true}')).toEqual({ v: 1, bookmarkDismissed: true });
    expect(parsePm('{"v":1,"theme":"dark","bookmarkDismissed":true}')).toEqual({
      v: 1,
      theme: 'dark',
      bookmarkDismissed: true,
    });
    for (const raw of ['{"v":1,"bookmarkDismissed":"true"}', '{"v":1,"bookmarkDismissed":1}']) {
      expect(parsePm(raw), raw).toEqual({ v: 1 });
    }
  });

  it('carries the Not now snooze timestamp, and only as a finite number', () => {
    expect(parsePm('{"v":1,"installSnoozedAt":1234}')).toEqual({ v: 1, installSnoozedAt: 1234 });
    for (const raw of ['{"v":1,"installSnoozedAt":"1234"}', '{"v":1,"installSnoozedAt":null}']) {
      expect(parsePm(raw), raw).toEqual({ v: 1 });
    }
  });

  it('ignores the legacy installDismissedAt field from installs and old dismissals', () => {
    // Old builds wrote this on appinstalled; keeping it suppressed the prompt
    // for up to 14 days after an uninstall. Ignoring it re-offers the install.
    expect(parsePm('{"v":1,"installDismissedAt":1234}')).toEqual({ v: 1 });
    expect(parsePm('{"v":1,"theme":"dark","installDismissedAt":1234}')).toEqual({ v: 1, theme: 'dark' });
  });

  it('survives corrupt or hostile input', () => {
    for (const raw of [null, '', 'not json', '[]', '"dark"', 'null', '42', '{"v":1,"theme":{}}']) {
      expect(parsePm(raw), String(raw)).toEqual({ v: 1 });
    }
  });
});
