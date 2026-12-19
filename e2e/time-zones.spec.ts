import { ED, MAYA, apiGet, apiSend, expect, reseed, test } from "./helpers";

test.beforeAll(reseed);

// 25 hours apart, so their dates always differ.
const AHEAD = "Pacific/Kiritimati";
const BEHIND = "Pacific/Pago_Pago";

const todayIn = (timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());

test("a deal is late for someone whose day is over, and not for someone still in it (R65, R14)", async ({
  page,
  openBrowser,
}) => {
  const deals = await apiGet<{ id: number; name: string }[]>(page, "/deals");
  const deal = deals.find((d) => d.name === "Inventory sync")!;
  await apiSend(page, "PUT", `/deals/${deal.id}`, { ...deal, close_date: todayIn(BEHIND) });

  const ahead = await openBrowser(ED, { timezoneId: AHEAD });
  const behind = await openBrowser(MAYA, { timezoneId: BEHIND });
  for (const browser of [ahead, behind]) {
    await browser.goto(`/deals/${deal.id}`);
    await expect(browser.getByRole("heading", { name: deal.name })).toBeVisible();
  }
  await expect(ahead.getByText("Late", { exact: true })).toBeVisible();
  await expect(behind.getByText("Late", { exact: true })).toHaveCount(0);
});
