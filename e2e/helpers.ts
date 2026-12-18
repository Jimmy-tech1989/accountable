import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { API_PORT, TEST_DB, WEB_PORT } from "../playwright.config";

export { expect };

const ROOT = path.resolve(__dirname, "..");
export const API = `http://127.0.0.1:${API_PORT}/api`;
const ALLOWED_HOSTS = new Set([`localhost:${WEB_PORT}`, `127.0.0.1:${WEB_PORT}`]);

/** Fill the test database with fresh sample data. Each spec file calls this before its tests. */
export function reseed() {
  execFileSync("uv", ["run", "python", "-m", "app.seed"], {
    cwd: path.join(ROOT, "backend"),
    env: { ...process.env, ACCOUNTABLE_DB: TEST_DB },
    stdio: "pipe",
  });
}

/**
 * Every test fails on any browser console error or warning (R48), and on any
 * request to another host, such as a font or script from the web (R2).
 */
export const test = base.extend<{ allow: RegExp[] }>({
  /** Problems a test causes on purpose, such as a save that's made to fail: it adds them to this list. */
  allow: [
    async ({ page }, use) => {
      const allow: RegExp[] = [];
      const problems: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error" || msg.type() === "warning") problems.push(`console ${msg.type()}: ${msg.text()}`);
      });
      page.on("response", (response) => {
        if (response.status() >= 400)
          problems.push(`HTTP ${response.status()}: ${response.request().method()} ${response.url()}`);
      });
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (url.protocol.startsWith("http") && !ALLOWED_HOSTS.has(url.host))
          problems.push(`outside request: ${request.url()}`);
      });
      await use(allow);
      const unexpected = problems.filter((p) => !allow.some((pattern) => pattern.test(p)));
      expect(unexpected, "console errors, warnings or outside requests").toEqual([]);
    },
    { auto: true },
  ],
});

/** Read from the API, to compare the screen with the data instead of hard-coding numbers. */
export async function apiGet<T>(page: Page, route: string): Promise<T> {
  const response = await page.request.get(`${API}${route}`);
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as T;
}

/** The rows of the table on the page, as the text of their first cell. */
export async function tableNames(page: Page): Promise<string[]> {
  return page.locator("tbody tr td:first-child").allInnerTexts();
}

/**
 * dnd-kit's pointer sensor ignores Playwright's instant dragTo, so press,
 * move in small steps and release with the mouse.
 */
export async function drag(
  page: Page,
  source: Locator,
  target: Locator,
  where: "top" | "middle" | "bottom" = "middle",
) {
  // dnd-kit ignores a new drag while the last drop is still animating.
  await page.locator('[data-testid="dragged-card"]').waitFor({ state: "detached" });
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("drag: element not visible");
  const startX = from.x + from.width / 2;
  const startY = from.y + from.height / 2;
  const endX = to.x + to.width / 2;
  const endY = where === "top" ? to.y + 4 : where === "bottom" ? to.y + to.height - 4 : to.y + to.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 4, startY + 4, { steps: 4 });
  await page.mouse.move(endX, endY, { steps: 24 });
  await page.waitForTimeout(150);
  await page.mouse.move(endX, endY + 1, { steps: 2 });
  await page.mouse.up();
}

export function dialog(page: Page) {
  return page.getByRole("dialog");
}
