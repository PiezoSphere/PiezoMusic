// Types for tools/serve.mjs, which is imported by tests/serve.test.ts and by
// tests/lighthouse.mjs (the ownership-probe contract and the bind check).
export declare const TOKEN_ENV: string;

export declare const TOKEN_PATH: string;

export declare function addressInUseMessage(port: number, dir: string): string;

export declare function resolveRequest(
  root: string,
  pathname: string,
): Promise<{ file: string } | { problem: 'forbidden' } | { problem: 'missing'; file: string }>;

export declare function parseRange(
  header: string | undefined | null,
  size: number,
): null | 'unsatisfiable' | { start: number; end: number };

export declare function audioOriginWarning(html: string | undefined, port: number): string | null;
