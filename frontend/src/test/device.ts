// The device's own light or dark setting, which jsdom doesn't have.

const listeners = new Set<() => void>();
let dark = false;

const query = {
  get matches() {
    return dark;
  },
  addEventListener: (_event: string, listener: () => void) => listeners.add(listener),
  removeEventListener: (_event: string, listener: () => void) => listeners.delete(listener),
};

window.matchMedia = () => query as unknown as MediaQueryList;

export function setDeviceMode(mode: "light" | "dark") {
  dark = mode === "dark";
  listeners.forEach((listener) => listener());
}
