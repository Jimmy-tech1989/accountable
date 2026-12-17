import { apiGet, dialog, expect, reseed, tableNames, test } from "./helpers";

test.beforeAll(reseed);

test("add, search, sort and edit an organization, and it survives a refresh", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await dialog(page).getByLabel("Name").fill("Juniper Labs");
  await dialog(page).getByLabel("Industry").fill("Research");
  await dialog(page).getByLabel("Website").fill("not a site");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page).getByText("Website must be a web address, such as example.com")).toBeVisible();
  await dialog(page).getByLabel("Website").fill("juniperlabs.io");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText("Organization saved")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search organizations" }).fill("research");
  expect(await tableNames(page)).toEqual(["Juniper Labs"]);
  await page.getByRole("searchbox", { name: "Search organizations" }).fill("");

  await page.getByRole("button", { name: "Name" }).click();
  const ascending = await tableNames(page);
  expect(ascending).toEqual([...ascending].sort((a, b) => a.localeCompare(b)));
  await page.getByRole("button", { name: "Name" }).click();
  expect(await tableNames(page)).toEqual([...ascending].reverse());

  await page.getByRole("button", { name: "Edit Juniper Labs" }).click();
  await dialog(page).getByLabel("Name").fill("Juniper Research Labs");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();

  await page.reload();
  await expect(page.getByRole("cell", { name: "Juniper Research Labs", exact: true })).toBeVisible();
});

test("the table shows counts and open value from the data (R22)", async ({ page }) => {
  type Org = { name: string; contact_count: number; open_deal_count: number; open_value_cents: number };
  const orgs = await apiGet<Org[]>(page, "/organizations");
  const kestrel = orgs.find((o) => o.name === "Kestrel Legal")!;
  await page.goto("/organizations");
  const row = page.getByRole("row").filter({ hasText: "Kestrel Legal" });
  const cells = row.getByRole("cell");
  await expect(cells.nth(3)).toHaveText(String(kestrel.contact_count));
  await expect(cells.nth(4)).toHaveText(String(kestrel.open_deal_count));
  await expect(cells.nth(5)).toHaveText(`$${(kestrel.open_value_cents / 100).toLocaleString("en-US")}`);
});

test("the organization page shows its contacts, deals and timeline (R25)", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("cell", { name: "Tidewater Credit Union", exact: true }).click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.getByRole("heading", { name: "Tidewater Credit Union" })).toBeVisible();
  const contacts = page.locator("section").filter({ has: page.getByRole("heading", { name: /^Contacts/ }) });
  await expect(contacts.getByRole("link", { name: "Isabel Torres" })).toBeVisible();
  const deals = page.locator("section").filter({ has: page.getByRole("heading", { name: /^Deals/ }) });
  await expect(deals.getByRole("link", { name: "Branch kiosks" })).toBeVisible();
  const entries = page.getByTestId("timeline-entry");
  await expect(entries.first()).toBeVisible();
  expect(await entries.count()).toBeGreaterThan(3);
  await expect(entries.first()).toContainText("Wants 14 kiosks");
});
