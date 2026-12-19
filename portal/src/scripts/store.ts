// One validated localStorage record, key `pm` (SPEC: light/dark toggle persists
// in the browser only). The boot script reads the same record with the same
// rules before paint; this module is the runtime reader/writer.
//
// Every access is wrapped: private mode, quota errors and corrupt data must
// never break a page. A record whose `v` is not 1 reads back as defaults.
export interface Pm {
  v: 1;
  theme?: 'light' | 'dark';
  /** false = the reader said no to the (already off-by-default) analytics loader.
   *  Only `false` is meaningful: absent means "no objection stated". */
  analytics?: boolean;
  /** true = the reader closed the bookmark prompt; absent means it can appear. */
  bookmarkDismissed?: boolean;
  /** Epoch ms when the reader chose Not now on the install prompt (14-day
   *  snooze). Cleared when the app installs; the legacy `installDismissedAt`
   *  field is ignored because old builds wrote it on install too, which kept
   *  suppressing the prompt after an uninstall. */
  installSnoozedAt?: number;
}

export const PM_KEY = 'pm';

export const DEFAULT_PM: Pm = { v: 1 };

/** Parses a raw record. Anything unknown is dropped, not guessed at. */
export function parsePm(raw: string | null): Pm {
  if (!raw) return { ...DEFAULT_PM };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return { ...DEFAULT_PM };
    const record = parsed as Record<string, unknown>;
    if (record.v !== 1) return { ...DEFAULT_PM };
    const out: Pm = { v: 1 };
    if (record.theme === 'light' || record.theme === 'dark') out.theme = record.theme;
    if (typeof record.analytics === 'boolean') out.analytics = record.analytics;
    if (typeof record.bookmarkDismissed === 'boolean') out.bookmarkDismissed = record.bookmarkDismissed;
    if (typeof record.installSnoozedAt === 'number' && Number.isFinite(record.installSnoozedAt)) {
      out.installSnoozedAt = record.installSnoozedAt;
    }
    return out;
  } catch {
    return { ...DEFAULT_PM };
  }
}

function storage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

export function readPm(): Pm {
  const store = storage();
  if (!store) return { ...DEFAULT_PM };
  try {
    return parsePm(store.getItem(PM_KEY));
  } catch {
    return { ...DEFAULT_PM };
  }
}

export function writePm(record: Pm): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(PM_KEY, JSON.stringify(record));
  } catch {
    /* private mode / quota: the choice is best-effort, the page still works */
  }
}

/** Undefined means "no choice yet": the boot script then follows the OS. */
export function getThemePref(): 'light' | 'dark' | undefined {
  return readPm().theme;
}

export function setThemePref(theme: 'light' | 'dark'): void {
  const record = readPm();
  record.theme = theme;
  writePm(record);
}
