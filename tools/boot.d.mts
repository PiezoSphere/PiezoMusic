// Types for tools/boot.mjs, which is imported by tests/theme-boot.test.ts.
export declare const BOOT_SOURCE: string;
export declare const BOOT_OUTPUT: string;

export declare function emitThemeBoot(): { source: string; output: string };

export declare function checkThemeBoot(output?: string): void;
