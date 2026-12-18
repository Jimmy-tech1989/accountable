import { API, apiGet, dialog, expect, reseed, tableNames, test } from "./helpers";

test.beforeAll(reseed);

type Deal = { id: number; name: string; late: boolean; stage: string; probability: number };

test("add, search, sort and edit a deal", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page).getByText("Name is required")).toBeVisible();
  await expect(dialog(page).getByText("Value is required")).toBeVisible();
  await dialog(page).getByLabel("Name").fill("Rooftop solar survey");
  await dialog(page).getByLabel("Value").fill("12,500");
  await dialog(page).getByLabel("Organization").selectOption({ label: "Summit Plastics" });
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText("Deal saved")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search deals" }).fill("rooftop");
  const row = page.getByRole("row").filter({ hasText: "Rooftop solar survey" });
  await expect(row).toContainText("$12,500");
  await expect(row).toContainText("10%");
  await expect(row).toContainText("New");
  await page.getByRole("searchbox", { name: "Search deals" }).fill("");

  await page.getByRole("button", { name: "Value (USD)" }).click();
  const values = await page.locator("tbody tr td:nth-child(5)").allInnerTexts();
  const numbers = values.map((v) => Number(v.replace(/[$,]/g, "")));
  const sorted = [...numbers].sort((a, b) => a - b);
  expect([sorted, [...sorted].reverse()]).toContainEqual(numbers);

  await page.getByRole("button", { name: "Edit Rooftop solar survey" }).click();
  await dialog(page).getByLabel("Name").fill("Rooftop solar survey, phase 1");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  expect(await tableNames(page)).toContain("Rooftop solar survey, phase 1");
});

test("late deals show Late (R24)", async ({ page }) => {
  const deals = await apiGet<Deal[]>(page, "/deals");
  const late = deals.filter((d) => d.late);
  expect(late.length).toBeGreaterThanOrEqual(4);
  await page.goto("/deals");
  await expect(page.locator("tbody tr").filter({ hasText: "Late" })).toHaveCount(late.length);
  for (const d of late) await expect(page.getByRole("row").filter({ hasText: d.name })).toContainText("Late");
});

test("changing the stage in the form adds a stage-change entry and updates the probability (R27)", async ({ page }) => {
  const deals = await apiGet<Deal[]>(page, "/deals");
  const deal = deals.find((d) => d.name === "Inventory sync")!;
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByText("40%")).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await dialog(page).getByLabel("Stage").selectOption("negotiation");
  await expect(dialog(page).getByLabel("Probability of close (%)")).toHaveValue("70");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();

  await expect(page.getByRole("heading", { name: /Inventory sync/ })).toContainText("Negotiation");
  await expect(page.getByText("70%")).toBeVisible();
  const first = page.getByTestId("timeline-entry").first();
  await expect(first).toContainText("Moved from Proposal to Negotiation");
  await expect(first.getByRole("button", { name: /Edit|Delete/ })).toHaveCount(0);

  await page.goto("/deals");
  await expect(page.getByRole("row").filter({ hasText: "Inventory sync" })).toContainText("70%");
});

test("the main contact stays picked when the organization changes", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const contact = dialog(page).getByLabel("Main contact");
  await contact.selectOption({ label: "Grace Muller" });
  for (const organization of ["Oakridge Clinics", "Kestrel Legal", "No organization"]) {
    await dialog(page).getByLabel("Organization").selectOption({ label: organization });
    await expect(contact.locator("option:checked")).toHaveText("Grace Muller");
  }
});

test("changing the stage and changing it back keeps a probability set by hand (R11)", async ({ page }) => {
  const deal = (await apiGet<Deal[]>(page, "/deals")).find((d) => d.name === "ERP integration")!;
  await page.request.put(`${API}/deals/${deal.id}`, { data: { ...deal, probability: 55 } });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const probability = dialog(page).getByLabel("Probability of close (%)");
  await dialog(page).getByLabel("Stage").selectOption("won");
  await expect(probability).toHaveValue("100");
  await dialog(page).getByLabel("Stage").selectOption("proposal");
  await expect(probability).toHaveValue("55");
});

test("a close date with a part missing isn't saved as no date, but a cleared one is (R16)", async ({ page }) => {
  type Dated = Deal & { close_date: string | null };
  const deal = (await apiGet<Dated[]>(page, "/deals")).find((d) => d.name === "Data warehouse")!;
  expect(deal.close_date).not.toBeNull();
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const closeDate = dialog(page).getByLabel("Close date");
  await closeDate.focus();
  await page.keyboard.press("Backspace");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page).getByText("Enter the whole date, or clear it")).toBeVisible();
  expect((await apiGet<Dated>(page, `/deals/${deal.id}`)).close_date).toBe(deal.close_date);

  await closeDate.fill("");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  expect((await apiGet<Dated>(page, `/deals/${deal.id}`)).close_date).toBeNull();
});
