// Types for tools/notices.mjs, which is imported by tests/embeds.test.ts.
export declare const NOTICE_SOURCE: string;

export declare const NOTICE_OUTPUT: string;

export declare const NOTICE_URL: string;

export declare function emitNotices(
  source?: string,
  output?: string,
): { source: string; output: string; bytes: number; sourceText: string };
