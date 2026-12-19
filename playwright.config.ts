import { defineConfig } from "@playwright/test";
import { PUBLISHABLE_KEY } from "./e2e/supabase-stand-in";

// The end-to-end tests run on their own ports, database and sign-in, so they never
// touch the user's data or Supabase, or clash with `npm run dev`.
export const API_PORT = 8100;
export const WEB_PORT = 5273;
export const STAND_IN_PORT = 8200;
export const STAND_IN_URL = `http://127.0.0.1:${STAND_IN_PORT}`;

/** The settings the app runs with in the tests. */
export const APP_ENV = {
  DATABASE_URL: "sqlite:///data/e2e.db",
  SUPABASE_URL: STAND_IN_URL,
  SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
};

const env = {
  ...APP_ENV,
  ACCOUNTABLE_API_PORT: String(API_PORT),
  ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
  STAND_IN_PORT: String(STAND_IN_PORT),
};

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // Also writes an HTML report when the CI variable is set
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node e2e/supabase-stand-in.ts",
      url: `${STAND_IN_URL}/auth/v1/.well-known/jwks.json`,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `cd backend && uv run python -m app.seed && uv run uvicorn app.main:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/health`,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Vite refuses a second dev server for one project unless told to; the tests may run beside `npm run dev`.
      command: "npm run dev -w frontend -- --bypass-lock",
      url: `http://localhost:${WEB_PORT}`,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
