import { spawn } from "node:child_process";
import path from "node:path";
import { APP_ENV } from "../playwright.config";
import { apiHeaders, dialog, expect, reseed, test } from "./helpers";

test.beforeAll(reseed);

const RESTART_PORT = 8102;

/** Start a second backend process on the test database: what a restart sees. */
async function freshBackend() {
  const child = spawn("uv", ["run", "uvicorn", "app.main:app", "--port", String(RESTART_PORT)], {
    cwd: path.resolve(__dirname, "..", "backend"),
    env: { ...process.env, ...APP_ENV },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i++) {
    try {
      const response = await fetch(`http://127.0.0.1:${RESTART_PORT}/health`);
      if (response.ok) return child;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("The second backend didn't start");
}

test("a change survives a refresh and a restart, and reseeding brings back the sample data (R5, R4)", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await dialog(page).getByLabel("Name").fill("Persistent Partners");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();

  await page.reload();
  await expect(page.getByRole("cell", { name: "Persistent Partners", exact: true })).toBeVisible();

  const backend = await freshBackend();
  try {
    const url = `http://127.0.0.1:${RESTART_PORT}/api/organizations`;
    const response = await fetch(url, { headers: await apiHeaders(page) });
    const names = ((await response.json()) as { name: string }[]).map((o) => o.name);
    expect(names).toContain("Persistent Partners");
  } finally {
    backend.kill();
  }

  reseed();
  await page.reload();
  await expect(page.getByRole("cell", { name: "Harbor Freightways", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Persistent Partners", exact: true })).toHaveCount(0);
});
