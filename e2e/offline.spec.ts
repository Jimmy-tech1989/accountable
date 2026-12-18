import { dialog, expect, reseed, test } from "./helpers";

test.beforeAll(reseed);

test("the app still loads and saves when the network drops while it's open (R2)", async ({ page }) => {
  await page.goto("/contacts");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  // What the browser sends when the network drops. The backend on this computer is still reachable;
  // Playwright's own offline mode would cut that off too.
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));

  await page.getByRole("button", { name: "Add contact" }).click();
  await dialog(page).getByLabel("Name").fill("Nadia Offline");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole("cell", { name: "Nadia Offline", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Deals", exact: true }).click();
  await expect(page.locator("tbody tr").first()).toBeVisible();
});
