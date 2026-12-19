import type { Page } from "@playwright/test";
import { MAYA, dialog, expect, reseed, test } from "./helpers";

test.beforeAll(reseed);

async function addOrganization(page: Page, name: string) {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await dialog(page).getByLabel("Name").fill(name);
  await save(page);
  await expect(dialog(page)).toBeHidden();
}

async function openOrganization(page: Page, name: string) {
  await page.goto("/organizations");
  await page.getByRole("cell", { name, exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

async function startEditing(page: Page, industry: string) {
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await dialog(page).getByLabel("Industry").fill(industry);
}

async function save(page: Page) {
  await dialog(page).getByRole("button", { name: "Save", exact: true }).click();
}

test("two people see each other's records, with the right names (R57)", async ({ page, openBrowser }) => {
  await addOrganization(page, "Shared Harvest");
  await openOrganization(page, "Shared Harvest");
  await expect(page.getByText("Added by Ed Donner")).toBeVisible();
  await expect(page.getByText("Last changed by")).toHaveCount(0);

  const mayasPage = await openBrowser(MAYA);
  await openOrganization(mayasPage, "Shared Harvest");
  await expect(mayasPage.getByText("Added by Ed Donner")).toBeVisible();
  await startEditing(mayasPage, "Farming");
  await save(mayasPage);
  await expect(dialog(mayasPage)).toBeHidden();

  await page.reload();
  await expect(page.getByText("Added by Ed Donner")).toBeVisible();
  await expect(page.getByText("Last changed by Maya Okafor")).toBeVisible();
});

for (const { choice, name, saved } of [
  { choice: "Load their version", name: "Conflict Canning", saved: "Maya's industry" },
  { choice: "Save mine anyway", name: "Conflict Catering", saved: "Ed's industry" },
]) {
  test(`editing the same record offers "${choice}" (R67)`, async ({ page, openBrowser, allow }) => {
    allow.push(/status of 409/, /HTTP 409: PUT/);
    await addOrganization(page, name);
    await openOrganization(page, name);
    await startEditing(page, "Ed's industry");

    const mayasPage = await openBrowser(MAYA);
    await openOrganization(mayasPage, name);
    await startEditing(mayasPage, "Maya's industry");
    await save(mayasPage);
    await expect(dialog(mayasPage)).toBeHidden();

    await save(page);
    const refused = dialog(page).getByRole("group", { name: "Maya Okafor changed this organization" });
    await expect(refused).toBeVisible();
    await expect(dialog(page).getByLabel("Industry")).toHaveValue("Ed's industry");
    await mayasPage.reload();
    await expect(mayasPage.getByText("Maya's industry").first()).toBeVisible();

    await refused.getByRole("button", { name: choice }).click();
    if (choice === "Load their version") {
      await expect(dialog(page).getByLabel("Industry")).toHaveValue("Maya's industry");
      await save(page);
    }
    await expect(dialog(page)).toBeHidden();

    await mayasPage.reload();
    await expect(mayasPage.getByText(saved).first()).toBeVisible();
  });
}
