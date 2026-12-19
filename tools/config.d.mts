// Types for tools/config.mjs, which is imported by tests and by the Astro pages.
export declare const GA_ID_PATTERN: RegExp;
export declare const GA_SCRIPT_ORIGIN: string;
export declare const GA_COLLECT_ORIGINS: readonly string[];
export declare const CF_ANALYTICS_TOKEN_PATTERN: RegExp;
export declare const CF_SCRIPT_ORIGIN: string;
export declare const CF_CONNECT_ORIGIN: string;
export declare const DEFAULT_CONTACT_EMAIL: string;
export declare const PLACEHOLDER_DOMAIN_SUFFIX: string;

export declare function gaIdFromEnv(raw?: string | null): string | null;
export declare function cfAnalyticsTokenFromEnv(raw?: string | null): string | null;

export declare function analyticsCspOrigins(measurementId?: string | null): {
  script: string[];
  connect: string[];
  img: string[];
};
export declare function cloudflareCspOrigins(token?: string | null): {
  script: string[];
  connect: string[];
  img: string[];
};

export declare function isPlaceholderEmail(email?: string | null): boolean;

export declare function contactEmailFromEnv(raw?: string | null): {
  email: string;
  placeholder: boolean;
  fellBack: boolean;
};

export declare function configReport(env?: Record<string, string | undefined>): {
  gaId: string | null;
  cfToken: string | null;
  contact: { email: string; placeholder: boolean; fellBack: boolean };
  lines: string[];
  warnings: string[];
};
