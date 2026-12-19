// Types for tools/headers.mjs, which is imported by tests/headers.test.ts.
export declare const DIST: string;
export declare const HEADERS_FILE: string;
export declare const TRACKS_DIR: string;
export declare const DEFAULT_AUDIO_ORIGIN: string;

export declare const CACHE: {
  html: string;
  asset: string;
  font: string;
  image: string;
  media: string;
  script: string;
  worker: string;
  manifest: string;
  index: string;
  text: string;
  none: string;
};

export declare const SECURITY_HEADERS: readonly (readonly [string, string])[];

export declare function audioOriginFromEnv(raw?: string | null): string;

export declare function embedFrameOrigins(tracks?: readonly Record<string, unknown>[] | null): string[];

export declare function readTracks(root?: string): Record<string, unknown>[];

export declare function stripOrphanAnalytics(distRoot?: string): string[];

export declare function cspDirectives(options?: {
  gaId?: string | null;
  cfToken?: string | null;
  audioOrigin?: string;
  frameOrigins?: readonly string[];
}): string[];

export declare function csp(options?: { gaId?: string | null; cfToken?: string | null; audioOrigin?: string; frameOrigins?: readonly string[] }): string;

export declare function htmlPaths(files: readonly string[]): string[];

export declare function htmlPatterns(files: readonly string[]): string[];

export declare function patternMatches(pattern: string, path: string): boolean;

export declare function parseHeaderBlocks(text: string): { pattern: string; headers: Record<string, string> }[];

export declare function cacheControlFor(path: string, blocks: { pattern: string; headers: Record<string, string> }[]): string | null;

export declare function headersFile(options?: {
  pages?: readonly string[];
  gaId?: string | null;
  cfToken?: string | null;
  audioOrigin?: string;
  frameOrigins?: readonly string[];
}): string;

export declare function writeHeaders(options?: {
  root?: string;
  dist?: string;
  env?: Record<string, string | undefined>;
}): {
  path: string;
  bytes: number;
  pages: number;
  gaId: string | null;
  cfToken: string | null;
  audioOrigin: string;
  frameOrigins: string[];
  csp: string;
};
