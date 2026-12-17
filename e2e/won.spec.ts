import { apiGet, dialog, expect, reseed, test } from "./helpers";

test.beforeAll(reseed);

type Deal = { id: number; name: string; value_cents: number; close_date: string | null };
type Dashboard = { today: string; headline: Record<string, number> };

test("moving a deal to Won sets its close date and updates the dashboard (R13, criterion 6)", async ({ page }) => {
  const before = await apiGet<Dashboard>(page, "/dashboard");
  const deal = (await apiGet<Deal[]>(page, "/deals")).find((d) => d.name === "Compliance reporting")!;

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await dialog(page).getByLabel("Stage").selectOption("won");
  await expect(dialog(page).getByLabel("Probability of close (%)")).toHaveValue("100");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();

  const after = (await apiGet<Deal[]>(page, "/deals")).find((d) => d.id === deal.id)!;
  expect(after.close_date).toBe(before.today);
  await expect(page.getByTestId("timeline-entry").first()).toContainText("Moved from Negotiation to Won");

  await page.getByRole("link", { name: "Dashboard" }).click();
  const won = before.headline.won_this_month_cents + deal.value_cents;
  await expect(page.getByTestId("fig-won-month")).toHaveText(`$${(won / 100).toLocaleString("en-US")} USD`);
  await expect(page.getByTestId("fig-won-count")).toHaveText(String(before.headline.won_this_month_count + 1));
  const twelve = before.headline.won_12_months_cents + deal.value_cents;
  await expect(page.getByTestId("fig-won-12")).toHaveText(`$${(twelve / 100).toLocaleString("en-US")} USD`);
  await expect(page.getByTestId("recent-activity").first()).toContainText("Moved from Negotiation to Won");
  await expect(page.getByTestId("recent-activity").first()).toContainText("Compliance reporting");
});
