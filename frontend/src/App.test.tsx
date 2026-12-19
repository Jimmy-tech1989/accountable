import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fails, renderApp, stubApi } from "./test/app";

test("the rail goes to each section", async () => {
  stubApi({ "GET /contacts": [], "GET /organizations": [], "GET /deals": [] });
  renderApp("/contacts");
  expect(await screen.findByRole("heading", { name: "Contacts" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Orgs" }));
  expect(await screen.findByRole("heading", { name: "Organizations" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: "Deals" }));
  expect(await screen.findByRole("heading", { name: "Deals" })).toBeInTheDocument();
});

test("an unknown address says there's no such page", () => {
  stubApi({});
  renderApp("/nowhere");
  expect(screen.getByRole("heading", { name: "No such page" })).toBeInTheDocument();
});

describe.each(["contact", "deal", "organization"])("%s page without its record", (what) => {
  test("says so when the record doesn't exist", async () => {
    stubApi({ [`GET /${what}s/9`]: fails(404, "Not found") });
    renderApp(`/${what}s/9`);
    expect(await screen.findByRole("heading", { name: `No such ${what}` })).toBeInTheDocument();
  });

  test("doesn't call it missing when the load failed", async () => {
    stubApi({ [`GET /${what}s/9`]: fails(500) });
    renderApp(`/${what}s/9`);
    expect(await screen.findByRole("alert")).toHaveTextContent(`Couldn't load this ${what}.`);
  });
});

test("a page that failed to load does so by itself once the connection is back (R2)", async () => {
  const routes: Record<string, unknown> = {};
  stubApi(routes);
  renderApp("/deals");
  expect(await screen.findByText(/Couldn't load deals/)).toBeInTheDocument();

  routes["GET /deals"] = [];
  act(() => {
    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("online"));
  });
  expect(await screen.findByText(/No deals yet/)).toBeInTheDocument();
});
