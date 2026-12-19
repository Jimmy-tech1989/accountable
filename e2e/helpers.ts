import { test as base, expect, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { API_PORT, APP_ENV, STAND_IN_PORT, STAND_IN_URL, WEB_PORT } from "../playwright.config";
import { ED, PASSWORD, type Person } from "./supabase-stand-in";

export { ED, LENA, MAYA, PASSWORD, type Person } from "./supabase-stand-in";
export { expect };

const ROOT = path.resolve(__dirname, "..");
export const API = `http://127.0.0.1:${API_PORT}/api`;
const ALLOWED_HOSTS = new Set([
  `localhost:${WEB_PORT}`,
  `127.0.0.1:${WEB_PORT}`,
  // The browser talks to it directly for signing in, as it does to Supabase
  `127.0.0.1:${STAND_IN_PORT}`,
]);
/** Where auth.ts keeps the session in the browser. */
const SESSION_KEY = "accountable-session";

/** Fill the test database with fresh sample data. Each spec file calls this before its tests. */
export function reseed() {
  execFileSync("uv", ["run", "python", "-m", "app.seed"], {
    cwd: path.join(ROOT, "backend"),
    env: { ...process.env, ...APP_ENV },
    stdio: "pipe",
  });
}

async function askStandIn(route: string, body: object = {}): Promise<Response> {
  const response = await fetch(`${STAND_IN_URL}${route}`, {
    method: "POST",
    headers: { apikey: APP_ENV.SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`The stand-in answered ${response.status} to ${route}: ${await response.text()}`);
  return response;
}

/** Give everyone their first password back, and end every session. */
export async function resetPeople() {
  await askStandIn("/test/reset");
}

/** End a person's sessions as if from Supabase. Their browser finds out when it next renews the session. */
export async function endSessions(person: Person) {
  await askStandIn("/test/end-sessions", { email: person.email });
}

type Session = { access_token: string };

async function newSession(person: Person): Promise<Session> {
  const credentials = { email: person.email, password: PASSWORD };
  const response = await askStandIn("/auth/v1/token?grant_type=password", credentials);
  return (await response.json()) as Session;
}

type BrowserState = Exclude<Parameters<BrowserContext["setStorageState"]>[0], string>;

/** What a browser remembers once this person has signed in, or nothing when there's no one. */
async function browserState(person: Person | null): Promise<BrowserState> {
  if (!person) return { cookies: [], origins: [] };
  const session = { name: SESSION_KEY, value: JSON.stringify(await newSession(person)) };
  return { cookies: [], origins: [{ origin: `http://localhost:${WEB_PORT}`, localStorage: [session] }] };
}

/** Note every console error or warning, failed request and outside request, on all of a browser's pages. */
function watch(context: BrowserContext, problems: string[]) {
  context.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") problems.push(`console ${msg.type()}: ${msg.text()}`);
  });
  context.on("response", (response) => {
    if (response.status() >= 400)
      problems.push(`HTTP ${response.status()}: ${response.request().method()} ${response.url()}`);
  });
  context.on("weberror", (error) => problems.push(`page error: ${error.error().message}`));
  context.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && !ALLOWED_HOSTS.has(url.host))
      problems.push(`outside request: ${request.url()}`);
  });
}

type Fixtures = {
  /** Who the test's own pages are signed in as. Null is signed out: `test.use({ signedInAs: null })`. */
  signedInAs: Person | null;
  /** Problems a test causes on purpose, such as a save that's made to fail: it adds them to this list. */
  allow: RegExp[];
  problems: string[];
  /** Open a page in a browser of its own, signed in as someone, or signed out with null. */
  openBrowser: (person: Person | null, options?: { timezoneId?: string }) => Promise<Page>;
};

/**
 * Pages start signed in. Every test fails on any browser console error or warning (R48), and
 * on any request to a host other than the app and the stand-in, such as a font from the web (R2).
 */
export const test = base.extend<Fixtures>({
  signedInAs: [ED, { option: true }],
  storageState: async ({ signedInAs }, use) => {
    await use(await browserState(signedInAs));
  },
  problems: async ({ context }, use) => {
    const problems: string[] = [];
    watch(context, problems);
    await use(problems);
  },
  allow: [
    async ({ problems }, use) => {
      const allow: RegExp[] = [];
      await use(allow);
      const unexpected = problems.filter((p) => !allow.some((pattern) => pattern.test(p)));
      expect(unexpected, "console errors, warnings or outside requests").toEqual([]);
    },
    { auto: true },
  ],
  openBrowser: async ({ browser, problems }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async (person, options = {}) => {
      const context = await browser.newContext({ ...options, storageState: await browserState(person) });
      contexts.push(context);
      watch(context, problems);
      return context.newPage();
    });
    for (const context of contexts) await context.close();
  },
});

const apiTokens = new Map<string, string>();

/** What the backend needs on a request a test makes itself. The app's own requests must bring their own. */
export async function apiHeaders(page: Page, person: Person = ED): Promise<Record<string, string>> {
  const token = apiTokens.get(person.id) ?? (await newSession(person)).access_token;
  apiTokens.set(person.id, token);
  const timeZone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  return { Authorization: `Bearer ${token}`, "X-Time-Zone": timeZone };
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Send a request to the API without the app, as Ed unless told otherwise. */
export async function apiSend(page: Page, method: Method, route: string, data?: object, person: Person = ED) {
  const headers = await apiHeaders(page, person);
  const response = await page.request.fetch(`${API}${route}`, { method, headers, data });
  expect(response.ok(), `${method} ${route} answered ${response.status()}`).toBeTruthy();
  return response;
}

/** Read from the API, to compare the screen with the data instead of hard-coding numbers. */
export async function apiGet<T>(page: Page, route: string): Promise<T> {
  return (await (await apiSend(page, "GET", route)).json()) as T;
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

/** Fill in the sign-in screen. */
export async function signIn(page: Page, person: Person, password = PASSWORD) {
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export const userMenuButton = (page: Page) => page.getByRole("button", { name: "User menu" });

/** Choose something in the user menu, such as "Dark" or "Sign out". */
export async function chooseInUserMenu(page: Page, choice: string) {
  await userMenuButton(page).click();
  await page.getByRole("menu").getByText(choice, { exact: true }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

export const searchBox = (page: Page) =>
  page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
