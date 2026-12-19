import {
  LENA,
  PASSWORD,
  chooseInUserMenu,
  dialog,
  expect,
  reseed,
  resetPeople,
  signIn,
  test,
  userMenuButton,
} from "./helpers";

test.beforeAll(reseed);

// Someone no other test file is signed in as
test.use({ signedInAs: LENA });
// Not afterAll, which would sign in again first, with the password from before
test.afterEach(resetPeople);

test("shows who is signed in, and works with the keyboard (R59)", async ({ page }) => {
  await page.goto("/deals");
  await expect(userMenuButton(page)).toHaveText("LP");
  await userMenuButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toContainText("Lena Park");
  await expect(page.getByRole("menu")).toContainText("lena.park@example.com");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(userMenuButton(page)).toBeFocused();
});

test("changing the password, then signing in with it (R66)", async ({ page, allow }) => {
  allow.push(/status of 400/, /HTTP 400: PUT .*\/user/);
  const newPassword = "another one for tests";
  await page.goto("/deals");
  await chooseInUserMenu(page, "Change password");
  await dialog(page).getByLabel("Current password").fill("not the password");
  await dialog(page).getByLabel("New password", { exact: true }).fill(newPassword);
  await dialog(page).getByLabel("New password again").fill(newPassword);
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page).getByText("Current password is wrong")).toBeVisible();

  await dialog(page).getByLabel("Current password").fill(PASSWORD);
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Password changed")).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();

  await chooseInUserMenu(page, "Sign out");
  await signIn(page, LENA, newPassword);
  await expect(page.locator("tbody tr").first()).toBeVisible();
});
