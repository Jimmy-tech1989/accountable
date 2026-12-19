/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";

// The only settings the browser is given. Never add DATABASE_URL: it holds the database password.
const BROWSER_SETTINGS = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];

function browserSettings(building: boolean) {
  const missing = BROWSER_SETTINGS.filter((name) => !process.env[name]);
  // Without them the built app could never sign anyone in. In development the backend says what's missing.
  if (building && missing.length > 0) throw new Error(`Missing settings: ${missing.join(", ")}`);
  return Object.fromEntries(
    BROWSER_SETTINGS.map((name) => [`import.meta.env.${name}`, JSON.stringify(process.env[name] ?? "")]),
  );
}

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Vite's own ways of passing settings to the browser, both off: env files, and any name with a prefix.
  envDir: false,
  envPrefix: [],
  define: browserSettings(command === "build"),
  server: {
    port: Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173),
    strictPort: true,
    proxy: { "/api": `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: "jsdom",
    globals: true,
    env: {
      // Not UTC at any time of year, so mixing up UTC and local time fails a test.
      TZ: "America/New_York",
      // Nothing answers here, whatever is set on this computer.
      SUPABASE_URL: "http://supabase.test",
      SUPABASE_PUBLISHABLE_KEY: "test-key",
    },
    setupFiles: ["./src/test/setup.ts"],
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/test/**"],
      reporter: ["text"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
    css: { modules: { classNameStrategy: "non-scoped" } },
  },
}));
