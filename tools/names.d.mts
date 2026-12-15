// Types for tools/names.mjs, which is imported by tests/names.test.ts.
export declare const DIR: string;

export declare function auditNames(entries: readonly { name: string; text: string }[]): {
  problems: string[];
  files: number;
};

export declare function readCatalog(dir?: string): { name: string; text: string }[];
