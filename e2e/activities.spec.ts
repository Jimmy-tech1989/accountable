import { apiGet, dialog, expect, reseed, test } from "./helpers";

test.beforeAll(reseed);

type Contact = { id: number; name: string };
type Deal = { id: number; name: string };

test("log a call with a follow-up from a contact, then edit and delete it (R28, R29)", async ({ page }) => {
  const contact = (await apiGet<Contact[]>(page, "/contacts")).find((c) => c.name === "Grace Muller")!;
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog(page).getByLabel("Contact")).toHaveValue(String(contact.id));
  await dialog(page).getByLabel("Description").fill("Called about the portal budget");
  await dialog(page).getByLabel("Follow-up date").fill("2099-01-15");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();

  const first = page.getByTestId("timeline-entry").first();
  await expect(first).toContainText("Called about the portal budget");
  await expect(first).toContainText("Follow up 15 Jan 2099");

  await first.getByRole("button", { name: "Edit Called about the portal budget" }).click();
  await dialog(page).getByLabel("Description").fill("Called about the portal budget, again");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByTestId("timeline-entry").first()).toContainText("again");

  await page.getByRole("button", { name: "Delete Called about the portal budget, again" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByTestId("timeline-entry").filter({ hasText: "Called about the portal budget" })).toHaveCount(0);
});

test("log one from a deal, with the deal filled in", async ({ page }) => {
  const deal = (await apiGet<Deal[]>(page, "/deals")).find((d) => d.name === "Data warehouse")!;
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog(page).getByLabel("Deal")).toHaveValue(String(deal.id));
  await dialog(page).getByLabel("Type").selectOption("email");
  await dialog(page).getByLabel("Description").fill("Sent the sizing workbook");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByTestId("timeline-entry").first()).toContainText("Sent the sizing workbook");
});

test("an activity needs a contact or a deal", async ({ page }) => {
  const deal = (await apiGet<Deal[]>(page, "/deals")).find((d) => d.name === "Data warehouse")!;
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await dialog(page).getByLabel("Deal").selectOption("");
  await dialog(page).getByLabel("Description").fill("Orphan");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page).getByText("Choose a contact or a deal, or both")).toBeVisible();
});

test("stage-change entries have no Edit or Delete", async ({ page }) => {
  const deal = (await apiGet<Deal[]>(page, "/deals")).find((d) => d.name === "Branch kiosks")!;
  await page.goto(`/deals/${deal.id}`);
  const stageChanges = page.getByTestId("timeline-entry").filter({ hasText: "Moved from" });
  await expect(stageChanges.first()).toBeVisible();
  for (const entry of await stageChanges.all()) {
    await expect(entry.getByRole("button")).toHaveCount(0);
  }
});

test("a follow-up shows on the dashboard until it's ticked Done (criterion 5)", async ({ page }) => {
  const contact = (await apiGet<Contact[]>(page, "/contacts")).find((c) => c.name === "Owen Fraser")!;
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await dialog(page).getByLabel("Description").fill("Check the bakery rollout dates");
  const soon = new Date();
  soon.setDate(soon.getDate() + 2);
  const iso = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, "0")}-${String(soon.getDate()).padStart(2, "0")}`;
  await dialog(page).getByLabel("Follow-up date").fill(iso);
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByTestId("timeline-entry").first()).toContainText("Check the bakery rollout dates");

  await page.getByRole("link", { name: "Dashboard" }).click();
  const item = page.getByTestId("follow-up").filter({ hasText: "Check the bakery rollout dates" });
  await expect(item).toBeVisible();
  await expect(item).toContainText("Owen Fraser");
  await expect(page.getByTestId("recent-activity").first()).toContainText("Check the bakery rollout dates");

  await item.getByRole("checkbox").click();
  await expect(item).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("follow-up").filter({ hasText: "Check the bakery rollout dates" })).toHaveCount(0);
});
