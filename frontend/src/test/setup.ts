import "@testing-library/jest-dom/vitest";
import "./device";
import { aSession, setSession } from "./session";

// jsdom has no layout, so it leaves these out. Radix, Recharts and cmdk need them to render.
class NoResize implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= NoResize;
Element.prototype.scrollIntoView ??= () => {};

beforeEach(() => setSession(aSession()));
