// Types for tools/lighthouse.mjs, which is imported by tests/lighthouse.test.ts.
export declare const DIST: string;

export declare const PORT: number;

export declare const ORIGIN: string;

export declare const NO_CHROME_MESSAGE: string;

export declare function chromeCandidates(): string[];

export declare function findChrome(candidates?: string[]): string | null;

export declare function waitForServer(timeoutMs?: number): Promise<boolean>;

export declare function wslProfileDirs(dir?: string): string[];
