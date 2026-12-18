// Runs the whole app in a test, at an address, against a stand-in for the backend.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { Toaster } from "sonner";
import { onTestFinished, vi } from "vitest";
import App from "../App";

type Answer = { status: number; body?: unknown };
type SentRequest = { method: string; path: string; body: unknown };

export const fails = (status: number, detail?: unknown): Answer => ({ status, body: { detail } });

/**
 * Answers the app's requests from `routes`, keyed like "GET /deals". A plain value is a 200, and
 * `fails` makes an error. A test can change `routes` as it goes. Returns the changes the app sent.
 */
export function stubApi(routes: Record<string, unknown>): SentRequest[] {
  const sent: SentRequest[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const path = url.replace(/^\/api/, "");
      const method = init.method ?? "GET";
      if (method !== "GET") sent.push({ method, path, body: init.body ? JSON.parse(String(init.body)) : undefined });

      const route = routes[`${method} ${path}`];
      if (route === undefined) throw new Error(`No answer for ${method} ${path}`);
      const { status, body } = isAnswer(route) ? route : { status: 200, body: route };
      return new Response(status === 204 ? null : JSON.stringify(body), { status });
    }),
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return sent;
}

function isAnswer(route: unknown): route is Answer {
  return typeof route === "object" && route !== null && typeof (route as Answer).status === "number";
}

export function renderApp(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
}
