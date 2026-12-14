// Types for tools/budgets.mjs, which is imported by tests/budgets.test.ts.
export declare const LIMITS: {
  homeHtml: number;
  initialJs: number;
  css: number;
  fonts: number;
  pageHtmlCss: number;
  searchIndex: number;
};

export declare const DIST: string;

export declare function walk(dir: string, exts?: readonly string[] | null, out?: string[]): string[];

export declare function catalog(root?: string): { slug: string; mood: string; kind?: unknown }[];

export declare function referencedScripts(html: string): string[];

export declare function inlineViolations(html: string): string[];

export declare function canonicalHrefs(html: string): string[];

export declare function ogTitles(html: string): string[];

export declare function sitemapPaths(xml: string): string[];

export declare function internalLinks(html: string): string[];

export declare function resolves(root: string, path: string): boolean;

export declare function audit(
  root?: string,
  report?: (line: { ok: boolean; text: string }) => void,
): { failures: string[] };
