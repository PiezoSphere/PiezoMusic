// Types for tools/embeds.mjs, which is imported by tests/embeds.test.ts.
export declare const STALE_DAYS: number;

export declare const ADS_STATUS: readonly (boolean | 'unverified')[];

export declare const TRACKS_DIR: string;

export declare const LEDGER: string;

export declare function daysBetween(from: string, to: string): number | null;

export declare function registrableHost(host: unknown): string;

export declare function allowedEmbedHosts(provider: unknown): string[];

export declare function embedHostAllowed(host: unknown, provider: unknown): boolean;

export declare function todayUtcString(): string;

export declare function auditProvider(
  provider: unknown,
  index?: number,
  today?: string,
): string[];

export declare function providersOf(ledger: unknown): unknown[];

export declare function auditEmbeds(options?: {
  tracks?: Record<string, unknown>[];
  ledger?: Record<string, unknown> | null;
  today?: string;
}): { failures: string[]; embedTracks: number; providers: number };

export declare function readTracks(root?: string): Record<string, unknown>[];

export declare function readLedger(root?: string): Record<string, unknown>;
