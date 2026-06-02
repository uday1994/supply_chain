/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/**
 * Environment configuration.
 *
 * Values are read from `import.meta.env` (Vite build-time injection) but can
 * be overridden at **runtime** via `window.__ENV__`, which a deployment can
 * populate by injecting a small inline <script> tag in index.html:
 *
 *   <script>
 *     window.__ENV__ = {
 *       VITE_API_BASE_URL: "https://real-api.example.com",
 *     };
 *   </script>
 *
 * Runtime values always win over build-time values.
 */

// Augment the global Window interface to allow __ENV__ injection.
declare global {
  interface Window {
    __ENV__?: Partial<ImportMetaEnv>;
  }
}

function getEnv(key: keyof ImportMetaEnv): string {
  // Runtime override takes precedence (set by deployment infrastructure).
  const runtimeOverride = window.__ENV__?.[key];
  if (runtimeOverride !== undefined && runtimeOverride !== '') {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return runtimeOverride;
  }
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return import.meta.env[key] ?? '';
}

export const env = {
  APP_NAME: getEnv('VITE_APP_NAME'),
  APP_VERSION: getEnv('VITE_APP_VERSION'),
  API_BASE_URL: getEnv('VITE_API_BASE_URL'),
  API_TIMEOUT_MS: Number(getEnv('VITE_API_TIMEOUT_MS')) || 15_000,
  IS_DEVTOOLS_ENABLED: getEnv('VITE_FEATURE_DEVTOOLS') === 'true',
  IS_DEV: import.meta.env.DEV,
  IS_PROD: import.meta.env.PROD,
  MODE: import.meta.env.MODE,
} as const;

export type Env = typeof env;
