// Light and dark mode (R50, R51). The mode is on <html>, where styles.css reads it.

export type Mode = "light" | "dark";

/** The script in index.html reads this key too, before any module loads. */
const STORAGE_KEY = "accountable-mode";

export function currentMode(): Mode {
  return document.documentElement.dataset.mode === "dark" ? "dark" : "light";
}

export function otherMode(mode: Mode): Mode {
  return mode === "dark" ? "light" : "dark";
}

export function setMode(mode: Mode) {
  document.documentElement.dataset.mode = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // The browser blocks storage, so the choice lasts until the page is reloaded.
  }
}
