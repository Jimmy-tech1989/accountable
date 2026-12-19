import { dialog, expect, reseed, test } from "./helpers";

test.beforeAll(reseed);

test("with the network down, saving says so and keeps what's typed, then works once it's back (R2)", async ({
  page,
  context,
  allow,
}) => {
  allow.push(/ERR_INTERNET_DISCONNECTED/);
  await page.goto("/contacts");
  await expect(page.locator("tbody tr").first()).toBeVisible();

  await page.getByRole("button", { name: "Add contact" }).click();
  await dialog(page).getByLabel("Name").fill("Nadia Offline");
  await context.setOffline(true);
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText("Check your connection");
  await expect(dialog(page).getByLabel("Name")).toHaveValue("Nadia Offline");

  await context.setOffline(false);
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole("cell", { name: "Nadia Offline", exact: true })).toBeVisible();
});
