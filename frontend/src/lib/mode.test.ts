import { afterEach, beforeEach, vi } from "vitest";
import indexHtml from "../../index.html?raw";
import { currentMode, setMode } from "./mode";

const root = document.documentElement;

/** What index.html does before the first paint. */
function openPage() {
  delete root.dataset.mode;
  const script = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)![1];
  new Function(script)();
}

beforeEach(() => localStorage.clear());

afterEach(() => {
  vi.restoreAllMocks();
  delete root.dataset.mode;
});

test("light when nothing is saved, or the saved value is unknown (R51)", () => {
  openPage();
  expect(currentMode()).toBe("light");

  setMode("dark");
  for (const key of Object.keys(localStorage)) localStorage.setItem(key, "purple");
  openPage();
  expect(currentMode()).toBe("light");
});

test("switching changes the page, and the choice is there when it opens again", () => {
  setMode("dark");
  expect(root).toHaveAttribute("data-mode", "dark");
  openPage();
  expect(currentMode()).toBe("dark");

  setMode("light");
  expect(currentMode()).toBe("light");
  openPage();
  expect(currentMode()).toBe("light");
});

test("with storage blocked, the page opens in light mode and still switches", () => {
  const blocked = () => {
    throw new DOMException("Blocked", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);

  openPage();
  expect(currentMode()).toBe("light");
  setMode("dark");
  expect(currentMode()).toBe("dark");
});
