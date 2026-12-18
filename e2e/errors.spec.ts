import { apiGet, expect, reseed, test } from "./helpers";

test.beforeAll(reseed);

for (const [path, one] of [
  ["deals", "deal"],
  ["contacts", "contact"],
  ["organizations", "organization"],
]) {
  test(`${path}: a failed load says so, and only a missing record is called missing`, async ({ page, allow }) => {
    allow.push(/status of (500|404|422)/, /HTTP (500|404|422)/);
    const [record] = await apiGet<{ id: number }[]>(page, `/${path}`);

    await page.goto(`/${path}/999999`);
    await expect(page.getByRole("heading", { name: `No such ${one}` })).toBeVisible();
    await page.goto(`/${path}/abc`);
    await expect(page.getByRole("heading", { name: `No such ${one}` })).toBeVisible();

    await page.goto(`/${path}/99999999999999999999`);
    await expect(page.getByRole("heading", { name: `No such ${one}` })).toBeVisible();

    await page.route("**/api/**", (route) => route.fulfill({ status: 500, body: "{}" }));
    await page.goto(`/${path}/${record.id}`);
    await expect(page.getByText(`Couldn't load this ${one}.`)).toBeVisible();
    await expect(page.getByText("No such")).toHaveCount(0);
    await page.goto(`/${path}`);
    await expect(page.getByText(`Couldn't load ${path}.`)).toBeVisible();
    await expect(page.getByText(`No ${path} yet`)).toHaveCount(0);
  });
}
