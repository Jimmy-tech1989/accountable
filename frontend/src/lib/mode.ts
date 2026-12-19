// Light and dark mode (R50, R51). The mode is on <html>, where styles.css reads it.

export const MODE_CHOICES = ["light", "dark", "system"] as const;
export type ModeChoice = (typeof MODE_CHOICES)[number];

/** The script in index.html reads this key too, before any module loads. */
const STORAGE_KEY = "accountable-mode";

const deviceIsDark = window.matchMedia("(prefers-color-scheme: dark)");
let choice = savedChoice();

function savedChoice(): ModeChoice {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return MODE_CHOICES.find((known) => known === saved) ?? "light";
  } catch {
    return "light";
  }
}

function applyChoice() {
  const dark = choice === "dark" || (choice === "system" && deviceIsDark.matches);
  document.documentElement.dataset.mode = dark ? "dark" : "light";
}

deviceIsDark.addEventListener("change", applyChoice);

export function currentChoice(): ModeChoice {
  return choice;
}

export function chooseMode(next: ModeChoice) {
  choice = next;
  applyChoice();
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // The browser blocks storage, so the choice lasts until the page is reloaded.
  }
}
