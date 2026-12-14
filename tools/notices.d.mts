// Types for tools/notices.mjs, which is imported by tests/embeds.test.ts and by
// portal/src/pages/credits.astro (for the two served paths).
export declare const NOTICE_SOURCE: string;

export declare const NOTICE_OUTPUT: string;

export declare const NOTICE_URL: string;

export declare const LICENSE_URL: string;

export declare const NOTICE_FILES: readonly { source: string; output: string; url: string }[];

export declare function emitNotices(
  source?: string,
  output?: string,
): { source: string; output: string; bytes: number; sourceText: string };

export declare function emitAllNotices(): { source: string; output: string; bytes: number; sourceText: string; url: string }[];
