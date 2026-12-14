// Types for tools/add-track.mjs, which is imported by tests/add-track.test.ts.
export declare const SLUG_PATTERN: RegExp;

export declare const MAX_SLUG_LENGTH: number;

export declare function slugError(slug: string | undefined): string | null;

export declare interface AddTrackStep {
  id: string;
  why: string;
  command: 'node' | 'npm';
  args: string[];
}

export declare function stepsFor(slug: string): AddTrackStep[];

export declare function cataloguedSlugs(dir?: string): string[];
