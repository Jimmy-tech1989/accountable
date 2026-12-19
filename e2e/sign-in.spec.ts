import type { Page } from "@playwright/test";
import { ED, MAYA, PASSWORD, apiGet, endSessions, expect, reseed, test, type Person } from "./helpers";

test.beforeAll(reseed);

async function signIn(page: Page, person: Person, password = PASSWORD) {
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

const signInButton = (page: Page) => page.getByRole("button", { name: "Sign in" });

test.describe("signed out", () => {
  test.use({ signedInAs: null });

  for (const [address, heading] of [
    ["/", /^\w+day, \d+ \w+$/],
    ["/pipeline", "Pipeline"],
    ["/deals", "Deals"],
    ["/contacts", "Contacts"],
    ["/organizations", "Organizations"],
  ] as const) {
    test(`${address} asks to sign in, then opens (R54)`, async ({ page }) => {
      const apiRequests: string[] = [];
      page.on("request", (request) => {
        if (new URL(request.url()).pathname.startsWith("/api")) apiRequests.push(request.url());
      });
      await page.goto(address);
      await expect(signInButton(page)).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(apiRequests, "requests that could only be refused").toEqual([]);
      await expect(page.getByRole("navigation")).toHaveCount(0);
      await signIn(page, ED);
      await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
      await expect(page).toHaveURL(address);
    });
  }

  test("a record's address asks to sign in, then opens the record (R54)", async ({ page }) => {
    const [deal] = await apiGet<{ id: number; name: string }[]>(page, "/deals");
    await page.goto(`/deals/${deal.id}`);
    await signIn(page, ED);
    await expect(page.getByRole("heading", { name: deal.name })).toBeVisible();
  });

  test("a wrong password and an unknown email get the same message (R54)", async ({ page, allow }) => {
    allow.push(/status of 400/, /HTTP 400: POST .*\/token/);
    await page.goto("/");
    const unknown = { ...ED, email: "nobody@example.com" };
    for (const [person, password] of [
      [ED, "not the password"],
      [unknown, PASSWORD],
    ] as const) {
      await signIn(page, person, password);
      await expect(page.getByRole("alert")).toHaveText("Email or password is wrong");
      await expect(page.getByLabel("Email")).toHaveValue(person.email);
    }
  });

  test("signing in lasts after a reload and in a new tab (R56)", async ({ page, context }) => {
    await page.goto("/deals");
    await signIn(page, ED);
    await expect(page.locator("tbody tr").first()).toBeVisible();
    await page.reload();
    await expect(page.locator("tbody tr").first()).toBeVisible();
    const secondTab = await context.newPage();
    await secondTab.goto("/contacts");
    await expect(secondTab.locator("tbody tr").first()).toBeVisible();
  });
});

test.describe("a session that ends by itself", () => {
  // Someone no other test file is signed in as
  test.use({ signedInAs: MAYA });

  test("shows the sign-in screen, and signing in again returns to the same address (R56)", async ({ page, allow }) => {
    allow.push(/status of 400/, /HTTP 400: POST .*grant_type=refresh_token/);
    await page.goto("/contacts");
    await expect(page.locator("tbody tr").first()).toBeVisible();

    await endSessions(MAYA);
    // Run the token out now, instead of waiting an hour. Not 0, which auth-js takes as no end at all
    await page.evaluate(() => {
      const session = JSON.parse(localStorage.getItem("accountable-session")!);
      localStorage.setItem("accountable-session", JSON.stringify({ ...session, expires_at: 1 }));
    });
    await page.getByRole("link", { name: "Orgs", exact: true }).click();
    await expect(signInButton(page)).toBeVisible();

    await signIn(page, MAYA);
    await expect(page).toHaveURL("/organizations");
    await expect(page.locator("tbody tr").first()).toBeVisible();
  });
});

test("signing out in one tab and in as someone else starts with nothing loaded in the other (R56)", async ({
  page,
  context,
}) => {
  await page.goto("/organizations");
  const rows = page.locator("tbody tr");
  await expect(rows.first()).toBeVisible();

  const secondTab = await context.newPage();
  await secondTab.goto("/deals");
  await expect(secondTab.locator("tbody tr").first()).toBeVisible();
  // The app's own function, as no button calls it yet
  await secondTab.evaluate(
    async (module) => ((await import(module)) as { signOut(): Promise<void> }).signOut(),
    "/src/auth.ts",
  );
  await expect(signInButton(secondTab)).toBeVisible();
  await expect(signInButton(page)).toBeVisible();
  await expect(rows).toHaveCount(0);

  // With the answers held back, any rows on the screen could only be left over from Ed
  let letAnswersThrough = () => {};
  const held = new Promise<void>((resolve) => (letAnswersThrough = resolve));
  await page.route("**/api/**", async (route) => {
    await held;
    await route.continue();
  });
  const asked = page.waitForRequest("**/api/organizations");
  await signIn(secondTab, MAYA);
  await asked;
  await expect(page.getByRole("heading", { name: "Organizations", level: 1 })).toBeVisible();
  await expect(rows).toHaveCount(0);
  letAnswersThrough();
  await expect(rows.first()).toBeVisible();
});
