import { apiGet, expect, reseed, test } from "./helpers";

test.beforeAll(reseed);

type Activity = { id: number; description: string; follow_up_date: string };
type Dashboard = {
  headline: Record<string, number>;
  months: { month: string; won_count: number }[];
  pipeline: { stage: string; count: number; value_cents: number }[];
  follow_ups: { overdue: Activity[]; upcoming: Activity[] };
  recent: Activity[];
};

const dollars = (cents: number) => `$${(cents / 100).toLocaleString("en-US")} USD`;

test("/ is the dashboard, and its figures match the API (R35, R36)", async ({ page }) => {
  const d = await apiGet<Dashboard>(page, "/dashboard");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^\w+day, \d+ \w+$/);
  await expect(page.getByText("How sales are going")).toBeVisible();
  await expect(page.getByTestId("fig-open-value")).toHaveText(dollars(d.headline.open_value_cents));
  await expect(page.getByTestId("fig-open-expected")).toHaveText(dollars(d.headline.open_expected_cents));
  await expect(page.getByTestId("fig-won-month")).toHaveText(dollars(d.headline.won_this_month_cents));
  await expect(page.getByTestId("fig-won-count")).toHaveText(String(d.headline.won_this_month_count));
  await expect(page.getByTestId("fig-overdue")).toHaveText(String(d.headline.overdue_count));
  await expect(page.getByTestId("fig-won-12")).toHaveText(dollars(d.headline.won_12_months_cents));
});

test("the charts are there (R37 to R39)", async ({ page }) => {
  const d = await apiGet<Dashboard>(page, "/dashboard");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Revenue won/ })).toBeVisible();
  const line = page.locator(".recharts-area-curve");
  await expect(line).toHaveCount(1);
  await expect(page.locator(".recharts-bar-rectangle")).toHaveCount(d.months.filter((m) => m.won_count > 0).length);
  await expect(page.locator(".recharts-funnel-trapezoid")).toHaveCount(5);
  for (const s of d.pipeline) {
    const row = page.getByTestId(`pipeline-${s.stage}`);
    await expect(row).toContainText(`${s.count} deal`);
    await expect(row).toContainText(`$${(s.value_cents / 100).toLocaleString("en-US")}`);
  }
});

test("overdue and upcoming follow-ups are listed in order (R41)", async ({ page }) => {
  const d = await apiGet<Dashboard>(page, "/dashboard");
  await page.goto("/");
  const items = page.getByTestId("follow-up");
  const expected = [...d.follow_ups.overdue, ...d.follow_ups.upcoming].map((a) => a.description);
  await expect(items).toHaveCount(expected.length);
  expect(await items.locator("> div:nth-child(2) > div:first-child").allInnerTexts()).toEqual(expected);
  for (let i = 0; i < d.follow_ups.overdue.length; i++) await expect(items.nth(i)).toContainText("Overdue");
  await expect(page.getByTestId("recent-activity")).toHaveCount(d.recent.length);
});

test("a chart tooltip shows exact figures in USD", async ({ page }) => {
  await page.goto("/");
  const bars = page.locator(".recharts-bar-rectangle");
  await bars.last().hover();
  await expect(page.locator(".recharts-tooltip-wrapper").filter({ hasText: /deals? won/ })).toContainText("USD");
});

test("the current month's label stays clear of the axis when nothing is won yet (R37)", async ({ page }) => {
  const d = await apiGet<{ months: { won_cents: number; won_count: number }[] }>(page, "/dashboard");
  Object.assign(d.months[d.months.length - 1], { won_cents: 0, won_count: 0 });
  await page.route("**/api/dashboard", (route) => route.fulfill({ json: d }));
  await page.goto("/");
  const chart = page.getByRole("region", { name: "How sales are going" });
  const label = (await chart.getByText(/^[A-Z][a-z]{2} \$0$/).boundingBox())!;
  const tick = (await chart.locator(".recharts-xAxis-tick-labels text, .recharts-xAxis text").first().boundingBox())!;
  expect(label.y + label.height).toBeLessThanOrEqual(tick.y);
});
