import { apiGet, dialog, expect, reseed, tableNames, test } from "./helpers";

test.beforeAll(reseed);

type Contact = { name: string; status: string };

test("filter by each status with its count (R23)", async ({ page }) => {
  const contacts = await apiGet<Contact[]>(page, "/contacts");
  await page.goto("/contacts");
  const filters = page.getByRole("group", { name: "Filter by status" });
  for (const [label, status] of [
    ["Lead", "lead"],
    ["Qualified", "qualified"],
    ["Customer", "customer"],
  ]) {
    const expected = contacts.filter((c) => c.status === status);
    const button = filters.getByRole("button", { name: new RegExp(`^${label}`) });
    await expect(button).toHaveText(`${label} ${expected.length}`);
    await button.click();
    await expect(page.locator("tbody tr")).toHaveCount(expected.length);
  }
  await filters.getByRole("button", { name: /^All/ }).click();
  await expect(page.locator("tbody tr")).toHaveCount(contacts.length);
});

test("add a lead, search, sort and edit, then open the page and follow the organization link", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await dialog(page).getByLabel("Name").fill("Quinn Harper");
  await dialog(page).getByLabel("Email").fill("quinn@");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page).getByText("Email must be an address such as name@example.com")).toBeVisible();
  await dialog(page).getByLabel("Email").fill("quinn@harper.example.com");
  await dialog(page).getByLabel("Organization").selectOption({ label: "Fernhill Hotels" });
  await expect(dialog(page).getByLabel("Status")).toHaveValue("lead");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();

  await page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name: /^Lead/ }).click();
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("harper");
  expect(await tableNames(page)).toEqual(["Quinn Harper"]);
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("");
  await page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name: /^All/ }).click();

  await page.getByRole("button", { name: "Name" }).click();
  await page.getByRole("button", { name: "Name" }).click();
  const descending = await tableNames(page);
  expect(descending).toEqual([...descending].sort((a, b) => b.localeCompare(a)));

  await page.getByRole("button", { name: "Edit Quinn Harper" }).click();
  await dialog(page).getByLabel("Status").selectOption("qualified");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole("row").filter({ hasText: "Quinn Harper" })).toContainText("Qualified");

  await page.getByRole("cell", { name: "Quinn Harper", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Quinn Harper/ })).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "Fernhill Hotels" }).click();
  await expect(page.getByRole("heading", { name: "Fernhill Hotels" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Quinn Harper" })).toBeVisible();
});

test("the contact page shows their deals and timeline (R26)", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("Victor Hale");
  await page.getByRole("cell", { name: "Victor Hale", exact: true }).click();
  await expect(page.getByRole("link", { name: "Summit Plastics" })).toBeVisible();
  await expect(page.getByRole("link", { name: "ERP integration" }).first()).toBeVisible();
  await expect(page.getByTestId("timeline-entry").first()).toBeVisible();
});
