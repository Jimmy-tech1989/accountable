/// <reference types="vite/client" />

/** The only two settings the browser is given, by vite.config.ts. */
interface ImportMetaEnv {
  readonly SUPABASE_URL: string;
  readonly SUPABASE_PUBLISHABLE_KEY: string;
}
