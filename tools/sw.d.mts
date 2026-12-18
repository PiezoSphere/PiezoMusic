// Types for tools/sw.mjs, imported by tests/pwa.test.ts.
export declare const DIST: string;
export declare const CACHE_VERSION_PLACEHOLDER: string;
export declare function buildVersion(distRoot?: string): string;
export declare function stampServiceWorker(options?: {
  root?: string;
  dist?: string;
}): { path: string; version: string; bytes: number };
