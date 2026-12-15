// Types for tools/lighthouse.mjs, which is imported by tests/lighthouse.test.ts.
export declare const DIST: string;

/** The default in lighthouserc.cjs — the single source for the port. */
export declare const DEFAULT_PORT: number;

export declare const PORT: number;

export declare const ORIGIN: string;

export declare const NO_CHROME_MESSAGE: string;

export declare function chromeCandidates(): string[];

export declare function findChrome(candidates?: string[]): string | null;

export declare function ownershipMatches(body: unknown, token: string): boolean;

export declare function waitForOwnServer(
  token: string,
  options?: { origin?: string; timeoutMs?: number },
): Promise<boolean>;

export declare function wslProfileDirs(dir?: string): string[];
