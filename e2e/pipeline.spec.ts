import type { Page } from "@playwright/test";
import { apiGet, apiSend, dialog, drag, expect, reseed, test } from "./helpers";

test.beforeEach(reseed);

type Deal = { id: number; name: string; stage: string; value_cents: number; probability: number; late: boolean };

const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const card = (page: Page, name: string) => page.locator(`[data-testid="deal-card"][data-deal="${name}"]`);

// Reading the order before the cards load would find none.
async function openPipeline(page: Page) {
  await page.goto("/pipeline");
  await expect(page.getByTestId("deal-card").first()).toBeVisible();
}

async function order(page: Page, stage: string): Promise<string[]> {
  return column(page, stage)
    .getByTestId("deal-card")
    .evaluateAll((cards) => cards.map((c) => c.getAttribute("data-deal") ?? ""));
}

const expectedOf = (d: Deal, probability = d.probability) => Math.floor((d.value_cents * probability + 50) / 100);

function dollars(cents: number) {
  return `$${Math.round(cents / 100).toLocaleString("en-US")}`;
}

test("drag a card to another column: stage, probability and totals change at once (R31, R32)", async ({ page }) => {
  const deals = await apiGet<Deal[]>(page, "/deals");
  const moving = deals.find((d) => d.name === "Fleet telematics pilot")!;
  const open = deals.filter((d) => !["won", "lost"].includes(d.stage));
  const expectedBefore = open.reduce((s, d) => s + expectedOf(d), 0);
  const expectedAfter = expectedBefore - expectedOf(moving) + expectedOf(moving, 20);
  const newCount = deals.filter((d) => d.stage === "new").length;
  const qualifiedCount = deals.filter((d) => d.stage === "qualified").length;

  // Hold the save, to check the screen changes before it finishes.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });

  await page.goto("/pipeline");
  await expect(page.getByTestId("open-expected")).toHaveText(dollars(expectedBefore));
  await drag(page, card(page, "Fleet telematics pilot"), card(page, "Cloud backup migration"), "top");

  await expect(column(page, "qualified").getByTestId("column-count")).toHaveText(String(qualifiedCount + 1));
  await expect(column(page, "new").getByTestId("column-count")).toHaveText(String(newCount - 1));
  await expect(page.getByTestId("open-expected")).toHaveText(dollars(expectedAfter));
  await expect(page.getByTestId("open-count")).toHaveText(String(open.length));
  await expect(card(page, "Fleet telematics pilot")).toContainText("20%");
  release();

  await expect
    .poll(async () => (await apiGet<Deal[]>(page, "/deals")).find((d) => d.id === moving.id)?.stage)
    .toBe("qualified");
  await page.goto("/deals");
  const row = page.getByRole("row").filter({ hasText: "Fleet telematics pilot" });
  await expect(row).toContainText("Qualified");
  await expect(row).toContainText("20%");
});

test("drag within a column, higher and lower, and the order stays after a refresh", async ({ page }) => {
  await openPipeline(page);
  const before = await order(page, "proposal");
  expect(before.length).toBeGreaterThanOrEqual(4);

  await drag(page, card(page, before[2]), card(page, before[0]), "top");
  await expect.poll(() => order(page, "proposal")).toEqual([before[2], before[0], before[1], ...before.slice(3)]);

  const now = await order(page, "proposal");
  // The cards below shift up as the top one leaves, so aim at the middle of the fourth.
  await drag(page, card(page, now[0]), card(page, now[3]), "middle");
  const expected = [now[1], now[2], now[3], now[0], ...now.slice(4)];
  await expect.poll(() => order(page, "proposal")).toEqual(expected);

  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(() => order(page, "proposal")).toEqual(expected);
});

test("drag with the keyboard (R34)", async ({ page }) => {
  await openPipeline(page);
  const before = await order(page, "negotiation");
  const last = before[before.length - 1];
  await card(page, last).locator("..").focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(300);
  await page.keyboard.press("Space");
  const expected = [...before.slice(0, -2), last, before[before.length - 2]];
  await expect.poll(() => order(page, "negotiation")).toEqual(expected);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(() => order(page, "negotiation")).toEqual(expected);
});

test("Add deal in a column starts the deal at that stage (R33)", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal to Proposal" }).click();
  await expect(dialog(page).getByLabel("Stage")).toHaveValue("proposal");
  await expect(dialog(page).getByLabel("Probability of close (%)")).toHaveValue("40");
  await dialog(page).getByLabel("Name").fill("Warehouse robotics study");
  await dialog(page).getByLabel("Value").fill("15000");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect.poll(async () => (await order(page, "proposal"))[0]).toBe("Warehouse robotics study");
  await expect(card(page, "Warehouse robotics study")).toContainText("40%");
});

test("late cards show Late", async ({ page }) => {
  const late = (await apiGet<Deal[]>(page, "/deals")).filter((d) => d.late);
  await page.goto("/pipeline");
  for (const d of late) await expect(card(page, d.name)).toContainText("Late");
  await expect(page.getByTestId("deal-card").filter({ hasText: "Late" })).toHaveCount(late.length);
});

test("a failed save puts the card back and says so", async ({ page, allow }) => {
  allow.push(/status of 500/, /HTTP 500/);
  await page.route("**/api/deals/*/move", (route) => route.fulfill({ status: 500, body: "{}" }));
  await openPipeline(page);
  const before = await order(page, "new");
  await drag(page, card(page, before[0]), column(page, "negotiation"));
  await expect(page.getByText("Couldn't move the deal, so it's back where it was.")).toBeVisible();
  await expect.poll(() => order(page, "new")).toEqual(before);
  expect(await order(page, "negotiation")).not.toContain(before[0]);
});

test("a card dropped below the last card or over the header goes to that end (R31)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1400 });
  await openPipeline(page);
  const before = await order(page, "qualified");
  await drag(page, card(page, before[0]), page.getByRole("button", { name: "Add deal to Qualified" }));
  const atEnd = [...before.slice(1), before[0]];
  await expect.poll(() => order(page, "qualified")).toEqual(atEnd);

  await drag(page, card(page, before[0]), column(page, "qualified").getByTestId("column-value"));
  await expect.poll(() => order(page, "qualified")).toEqual(before);

  // Into another column, below its last card.
  const proposal = await order(page, "proposal");
  await drag(page, card(page, before[0]), page.getByRole("button", { name: "Add deal to Proposal" }));
  await expect.poll(() => order(page, "proposal")).toEqual([...proposal, before[0]]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(() => order(page, "proposal")).toEqual([...proposal, before[0]]);
});

test("a card can be dropped into an empty column", async ({ page }) => {
  for (const d of (await apiGet<Deal[]>(page, "/deals")).filter((d) => d.stage === "negotiation")) {
    await apiSend(page, "DELETE", `/deals/${d.id}`);
  }
  await openPipeline(page);
  const [first] = await order(page, "new");
  await drag(page, card(page, first), column(page, "negotiation").getByText("No deals at this stage"));
  await expect.poll(() => order(page, "negotiation")).toEqual([first]);
});

for (const firstFails of [false, true]) {
  test(`two quick moves with a slow first save ${firstFails ? "that fails " : ""}end as the backend has them`, async ({
    page,
    allow,
  }) => {
    if (firstFails) allow.push(/status of 500/, /HTTP 500/);
    let moves = 0;
    await page.route("**/api/deals/*/move", async (route) => {
      const first = moves++ === 0;
      if (first && firstFails) {
        await page.waitForTimeout(2500);
        return route.fulfill({ status: 500, body: "{}" });
      }
      const response = await route.fetch();
      if (first) await page.waitForTimeout(2500);
      await route.fulfill({ response });
    });
    await openPipeline(page);
    const before = await order(page, "new");
    await drag(page, card(page, before[0]), page.getByRole("button", { name: "Add deal to Qualified" }));
    await drag(page, card(page, before[1]), page.getByRole("button", { name: "Add deal to Proposal" }));
    if (!firstFails) {
      // The first save finishing doesn't put the second card back while its own save is waiting.
      await expect(column(page, "proposal").locator(`[data-deal="${before[1]}"]`)).toBeVisible();
    }
    await expect.poll(() => moves).toBe(2);
    await page.waitForTimeout(3000);
    for (const stage of ["new", "qualified", "proposal"]) {
      const saved = (await apiGet<Deal[]>(page, "/deals")).filter((d) => d.stage === stage).map((d) => d.name);
      expect(await order(page, stage)).toEqual(saved);
    }
    expect(await order(page, "proposal")).toContain(before[1]);
    expect((await order(page, "new")).includes(before[0])).toBe(firstFails);
  });
}

test("Cmd-click or Ctrl-click on a card's name opens the deal in a new tab only", async ({ page }) => {
  await page.goto("/pipeline");
  const opened = page.context().waitForEvent("page");
  await card(page, "Fleet telematics pilot")
    .getByRole("link")
    .click({ modifiers: ["ControlOrMeta"] });
  await expect(await opened).toHaveURL(/\/deals\/\d+$/);
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(page.getByTestId("column-new")).toBeVisible();
});

test("a click anywhere on a card opens the deal", async ({ page }) => {
  await page.goto("/pipeline");
  const box = await card(page, "Fleet telematics pilot").boundingBox();
  if (!box) throw new Error("The card isn't on the screen");
  await page.mouse.click(box.x + box.width - 8, box.y + box.height - 8);
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { name: "Fleet telematics pilot" })).toBeVisible();
});
