import "@testing-library/jest-dom/vitest";
import { aSession, setSession } from "./session";

// jsdom has no layout, so it leaves these out. Radix and Recharts need them to render.
class NoResize implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= NoResize;

beforeEach(() => setSession(aSession()));
