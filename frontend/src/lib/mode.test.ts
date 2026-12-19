import { afterEach, beforeEach, vi } from "vitest";
import indexHtml from "../../index.html?raw";
import { setDeviceMode } from "../test/device";

const root = document.documentElement;

/** Loads the page afresh: what index.html does before the first paint, then the module. */
async function openPage() {
  delete root.dataset.mode;
  const script = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)![1];
  new Function(script)();
  const modeAtFirstPaint = root.dataset.mode ?? "light";
  vi.resetModules();
  return { ...(await import("./mode")), modeAtFirstPaint };
}

beforeEach(() => localStorage.clear());

afterEach(() => {
  vi.restoreAllMocks();
  setDeviceMode("light");
  delete root.dataset.mode;
});

test("light until another choice is made, whatever the device's setting (R51)", async () => {
  setDeviceMode("dark");
  const page = await openPage();
  expect(page.modeAtFirstPaint).toBe("light");
  expect(page.currentChoice()).toBe("light");
});

test("an unknown saved value counts as no choice", async () => {
  (await openPage()).chooseMode("dark");
  for (const key of Object.keys(localStorage)) localStorage.setItem(key, "purple");
  const page = await openPage();
  expect(page.modeAtFirstPaint).toBe("light");
  expect(page.currentChoice()).toBe("light");
});

test.each(["light", "dark"] as const)("%s takes effect at once and is remembered", async (mode) => {
  setDeviceMode(mode === "dark" ? "light" : "dark");
  (await openPage()).chooseMode(mode);
  expect(root).toHaveAttribute("data-mode", mode);

  const page = await openPage();
  expect(page.modeAtFirstPaint).toBe(mode);
  expect(page.currentChoice()).toBe(mode);
});

test("System follows the device, and changes with it while the app is open (R50)", async () => {
  setDeviceMode("dark");
  (await openPage()).chooseMode("system");
  expect(root).toHaveAttribute("data-mode", "dark");

  const page = await openPage();
  expect(page.modeAtFirstPaint).toBe("dark");
  expect(page.currentChoice()).toBe("system");

  setDeviceMode("light");
  expect(root).toHaveAttribute("data-mode", "light");
  setDeviceMode("dark");
  expect(root).toHaveAttribute("data-mode", "dark");
});

test("the device's setting changes nothing after choosing Light", async () => {
  (await openPage()).chooseMode("light");
  setDeviceMode("dark");
  expect(root).toHaveAttribute("data-mode", "light");
});

test("with storage blocked, the page opens in light mode and still switches", async () => {
  const blocked = () => {
    throw new DOMException("Blocked", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);

  const page = await openPage();
  expect(page.modeAtFirstPaint).toBe("light");
  page.chooseMode("dark");
  expect(page.currentChoice()).toBe("dark");
  expect(root).toHaveAttribute("data-mode", "dark");
});
