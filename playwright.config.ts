import { defineConfig } from "@playwright/test";

// The end-to-end tests run on their own ports and database, so they never
// touch the user's data or clash with `npm run dev`.
export const API_PORT = 8100;
export const WEB_PORT = 5273;
export const TEST_DB = "data/e2e.db";

const env = {
  ACCOUNTABLE_DB: TEST_DB,
  ACCOUNTABLE_API_PORT: String(API_PORT),
  ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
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
      command: `cd backend && uv run python -m app.seed && uv run uvicorn app.main:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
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
