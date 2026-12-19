import { apiSend, expect, reseed, searchBox, test } from "./helpers";

test.beforeAll(reseed);

test("finds each kind of record in any case, and opens it with the keyboard (R60 to R62)", async ({ page }) => {
  await page.goto("/");
  for (const [typed, group, name] of [
    ["KESTREL", "Organizations", "Kestrel Legal"],
    ["priya", "Contacts", "Priya Shah"],
    ["loud back", "Deals", "Cloud backup migration"],
  ]) {
    await searchBox(page).fill(typed);
    await expect(page.getByRole("group", { name: group }).getByRole("option", { name })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    await expect(searchBox(page)).toHaveValue("");
  }
});

test("a click opens a result, and a record just added is found, accent included (R61)", async ({ page }) => {
  await page.goto("/pipeline");
  await apiSend(page, "POST", "/organizations", { name: "Élan Vital" });
  await searchBox(page).fill("élan");
  await page.getByRole("option", { name: "Élan Vital" }).click();
  await expect(page.getByRole("heading", { name: "Élan Vital", level: 1 })).toBeVisible();
});

test("says when there are more, when nothing matches and when the search fails (R62)", async ({ page, allow }) => {
  await page.goto("/contacts");
  await searchBox(page).fill("a");
  await expect(
    page
      .getByRole("listbox")
      .getByText(/^5 of \d+ shown$/)
      .first(),
  ).toBeVisible();

  await searchBox(page).fill("zzzz");
  await expect(page.getByText('Nothing found for "zzzz"')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/Nothing found/)).toHaveCount(0);

  allow.push(/status of 500/, /HTTP 500/);
  await page.route("**/api/search*", (route) => route.fulfill({ status: 500, json: {} }));
  await searchBox(page).fill("kestrel");
  await expect(page.getByRole("alert")).toContainText("Couldn't search");
});
