// Types for tools/budgets.mjs, which is imported by tests/budgets.test.ts.
/** SPEC §9's binary kilobyte: 30 KB = 30 × 1024 bytes, the stricter reading. */
export declare const KB: number;

export declare const LIMITS: {
  homeHtml: number;
  initialJs: number;
  css: number;
  fonts: number;
  pageHtmlCss: number;
  searchIndex: number;
  queueManifest: number;
};

export declare const DIST: string;

export declare function walk(dir: string, exts?: readonly string[] | null, out?: string[]): string[];

export declare function catalog(root?: string): { slug: string; mood: string; kind?: unknown }[];

export declare function referencedScripts(html: string): string[];

export declare function referencedAssets(html: string): {
  stylesheets: string[];
  links: string[];
  images: string[];
  scripts: string[];
};

export declare function moduleImports(source: string): string[];

export declare function importedPath(importerPath: string, specifier: string): string | null;

export declare function scriptClosure(
  root: string,
  entries: readonly string[],
  options?: { maxFiles?: number },
): { files: { path: string; file: string }[]; missing: string[] };

export declare function inlineViolations(html: string): string[];

export declare function canonicalHrefs(html: string): string[];

export declare function ogTitles(html: string): string[];

export declare function sitemapPaths(xml: string): string[];

export declare function internalLinks(html: string): string[];

export declare function resolves(root: string, path: string): boolean;

export declare function fileResolves(root: string, path: string): boolean;

export declare function headersProblems(options?: {
  headersText?: string;
  pageFiles?: readonly string[];
  assetPaths?: readonly string[];
}): string[];

export declare function isLoopbackHost(host: unknown): boolean;

export declare function originProblems(
  name: string,
  raw: unknown,
  options?: { allowPath?: boolean },
): string[];

export declare function deployOriginProblems(env?: Record<string, string | undefined>): string[];
export declare function deployContactProblems(env?: Record<string, string | undefined>): string[];

export declare function loopbackHits(root?: string): { file: string; match: string }[];

export declare function deployAudit(options?: {
  root?: string;
  env?: Record<string, string | undefined>;
  report?: (line: { ok: boolean; text: string }) => void;
}): { failures: string[] };

export declare function audit(
  root?: string,
  report?: (line: { ok: boolean; text: string }) => void,
): { failures: string[] };
