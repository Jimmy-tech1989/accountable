import type { Page } from "@playwright/test";
import { apiGet, dialog, expect, reseed, test } from "./helpers";

test.beforeAll(reseed);

const PAGE_LIGHT = "rgb(240, 244, 245)";
const PAGE_DARK = "rgb(4, 35, 46)";
const BLACK = "rgb(0, 0, 0)";
const MIDNIGHT = "rgb(7, 59, 76)";
const SEA_MIST = "rgb(205, 216, 219)";

const SECTIONS = ["/", "/pipeline", "/deals", "/contacts", "/organizations"];
const RECORDS = ["deals", "contacts", "organizations"];

const toDark = (page: Page) => page.getByRole("button", { name: "Switch to dark mode" });
const toLight = (page: Page) => page.getByRole("button", { name: "Switch to light mode" });

async function openInDarkMode(page: Page, path: string) {
  await page.goto(path);
  await toDark(page).click();
  await expect(toLight(page)).toBeVisible();
}

async function recordPaths(page: Page): Promise<string[]> {
  const paths: string[] = [];
  for (const kind of RECORDS) {
    const [record] = await apiGet<{ id: number }[]>(page, `/${kind}`);
    paths.push(`/${kind}/${record.id}`);
  }
  return paths;
}

test("light is the default, and the choice is remembered after a reload (R50, R51)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", PAGE_LIGHT);

  await toDark(page).click();
  await expect(body).toHaveCSS("background-color", PAGE_DARK);
  await page.reload();
  await expect(toLight(page)).toBeVisible();
  await expect(body).toHaveCSS("background-color", PAGE_DARK);

  await toLight(page).click();
  await expect(body).toHaveCSS("background-color", PAGE_LIGHT);
  await page.reload();
  await expect(toDark(page)).toBeVisible();
  await expect(body).toHaveCSS("background-color", PAGE_LIGHT);
});

test("the toggle is on every page (R50)", async ({ page, allow }) => {
  allow.push(/status of 404/, /HTTP 404/);
  for (const path of [...SECTIONS, ...(await recordPaths(page)), "/deals/999999", "/nowhere"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
    await expect(toDark(page), path).toBeInViewport({ ratio: 1 });
  }
});

test("on a short window the toggle can still be reached (R50)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 420 });
  await page.goto("/deals");
  await toDark(page).click();
  await expect(toLight(page)).toBeInViewport({ ratio: 1 });
});

test("switching keeps what's typed in a search box (R50)", async ({ page }) => {
  await page.goto("/deals");
  const search = page.getByRole("searchbox", { name: "Search deals" });
  await search.fill("kiosk");
  const rows = page.locator("tbody tr");
  await expect(rows.first()).toContainText(/kiosk/i);
  const found = await rows.count();
  await toDark(page).click();
  await expect(toLight(page)).toBeVisible();
  await expect(search).toHaveValue("kiosk");
  await expect(rows).toHaveCount(found);
});

test("a reload in dark mode is dark before the app's JavaScript runs (R51)", async ({ page }) => {
  await openInDarkMode(page, "/");
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/src/main.tsx*", async (route) => {
    await held;
    await route.continue();
  });

  // The page never finishes loading while its script is held back.
  await page.reload({ waitUntil: "commit" });
  await expect(page.locator("body")).toHaveCSS("background-color", PAGE_DARK);
  await expect(page.locator("#root")).toBeEmpty();

  release();
  await expect(toLight(page)).toBeVisible();
});

test("dialogs, form fields, tooltips and messages are dark too (R52)", async ({ page }) => {
  await openInDarkMode(page, "/");
  // The browser draws its own dropdowns, date pickers and scrollbars to match this.
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");

  await page.locator(".recharts-bar-rectangle").last().hover();
  const tooltip = page.locator(".recharts-tooltip-wrapper").filter({ hasText: "won" }).locator("> div");
  await expect(tooltip).toHaveCSS("background-color", SEA_MIST);
  await expect(tooltip).toHaveCSS("color", MIDNIGHT);

  await page.goto("/organizations");
  await page
    .getByRole("button", { name: /^Edit / })
    .first()
    .click();
  await expect(dialog(page)).toHaveCSS("background-color", BLACK);
  await expect(dialog(page)).toHaveCSS("color", SEA_MIST);
  await expect(dialog(page).getByLabel("Name")).toHaveCSS("color", SEA_MIST);

  await dialog(page).getByRole("button", { name: "Save" }).click();
  const message = page.locator("[data-sonner-toast]");
  await expect(message).toHaveCSS("background-color", SEA_MIST);
  await expect(message).toHaveCSS("color", MIDNIGHT);
});

test("a dragged card stands out from the black cards under it (concern 15)", async ({ page }) => {
  await openInDarkMode(page, "/pipeline");
  const cards = page.getByTestId("deal-card");
  await expect(cards.first()).toHaveCSS("background-color", BLACK);
  await cards.first().hover();
  await page.mouse.down();
  await cards.nth(1).hover({ force: true });

  await expect(page.getByTestId("dragged-card")).toHaveCSS("background-color", MIDNIGHT);
  expect(await lowContrastText(page)).toEqual([]);

  await page.keyboard.press("Escape");
  await page.mouse.up();
});

/**
 * The small text on the page with less than 4.5:1 contrast. It looks through see-through
 * backgrounds to the element behind, but can't see one element drawn over another.
 */
function lowContrastText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type Rgba = [number, number, number, number];
    const WHITE = "255,255,255";
    const WHITE_ALLOWED_ON = ["17,138,178", "239,71,111"]; // Cerulean and Raspberry (concern 14)

    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const parsed = new Map<string, Rgba>();
    const parse = (color: string): Rgba => {
      if (!parsed.has(color)) {
        canvas.clearRect(0, 0, 1, 1);
        canvas.fillStyle = color;
        canvas.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
        parsed.set(color, [r, g, b, a / 255]);
      }
      return parsed.get(color)!;
    };
    const over = ([r, g, b, a]: Rgba, below: Rgba): Rgba => {
      const mix = (top: number, bottom: number) => Math.round(top * a + bottom * (1 - a));
      return [mix(r, below[0]), mix(g, below[1]), mix(b, below[2]), 1];
    };
    const backgroundOf = (element: Element | null): Rgba => {
      if (!element) return [255, 255, 255, 1];
      const own = parse(getComputedStyle(element).backgroundColor);
      return own[3] === 1 ? own : over(own, backgroundOf(element.parentElement));
    };
    const luminance = (color: Rgba) => {
      const [r, g, b] = color.slice(0, 3).map((value) => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: Rgba, b: Rgba) => {
      const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
      return (light + 0.05) / (dark + 0.05);
    };
    const isSmall = (style: CSSStyleDeclaration) => {
      const size = parseFloat(style.fontSize);
      return size < 18.66 || (size < 24 && Number(style.fontWeight) < 700);
    };

    const problems = new Set<string>();
    const check = (text: string, element: Element, style: CSSStyleDeclaration) => {
      if (!isSmall(style)) return;
      const background = backgroundOf(element);
      const color = over(parse(element instanceof SVGElement ? style.fill : style.color), background);
      const [front, back] = [color, background].map((c) => c.slice(0, 3).join());
      if (front === WHITE && WHITE_ALLOWED_ON.includes(back)) return;
      const ratio = contrast(color, background);
      if (ratio < 4.5) problems.add(`"${text}" ${front} on ${back}: ${ratio.toFixed(2)}`);
    };

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent!.trim();
      const element = walker.currentNode.parentElement!;
      if (text && element.checkVisibility() && !element.closest(".visually-hidden, script, style, option"))
        check(text, element, getComputedStyle(element));
    }
    for (const field of document.querySelectorAll("input[placeholder], textarea[placeholder]"))
      check(field.getAttribute("placeholder")!, field, getComputedStyle(field, "::placeholder"));
    return [...problems];
  });
}

test("small text has at least 4.5:1 contrast in dark mode (R53)", async ({ page }) => {
  await openInDarkMode(page, "/");
  for (const path of [...SECTIONS, ...(await recordPaths(page))]) {
    await page.goto(path);
    await expect(toLight(page)).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await lowContrastText(page), path).toEqual([]);
  }

  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page).getByText("Name is required")).toBeVisible();
  expect(await lowContrastText(page), "a form with errors").toEqual([]);
});
