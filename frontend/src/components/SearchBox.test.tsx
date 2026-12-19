import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { fails, renderApp, stubApi } from "../test/app";
import type { SearchResults } from "../types";

const none = { found: 0, results: [] };

function found(groups: Partial<SearchResults>): SearchResults {
  return { organizations: none, contacts: none, deals: none, ...groups };
}

const northwind = { found: 1, results: [{ id: 1, name: "Northwind Ltd" }] };
const northDeal = {
  found: 1,
  results: [{ id: 8, name: "North depot", organization_name: "Harbor Co", stage: "proposal" as const }],
};

function openWith(routes: Record<string, unknown>) {
  stubApi({ "GET /contacts": [], ...routes });
  renderApp("/contacts");
  return screen.getByRole("combobox", { name: "Search organizations, contacts and deals" });
}

const searches = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([url]) => String(url))
    .filter((url) => url.includes("/search"));

test("waits for a pause in the typing, then asks once (R60)", async () => {
  const box = openWith({ "GET /search?q=north": found({ organizations: northwind }) });
  await userEvent.type(box, " north ");
  expect(await screen.findByRole("option", { name: "Northwind Ltd" })).toBeInTheDocument();
  expect(searches()).toEqual(["/api/search?q=north"]);
});

test("groups the results, with the organization, the stage and how many there are (R62)", async () => {
  const contacts = {
    found: 12,
    results: [1, 2, 3, 4, 5].map((id) => ({ id, name: `Nora ${id}`, organization_name: null })),
  };
  const box = openWith({ "GET /search?q=no": found({ contacts, deals: northDeal }) });
  await userEvent.type(box, "no");

  const people = await screen.findByRole("group", { name: /Contacts/ });
  expect(people).toHaveAccessibleName(/5 of 12 shown/);
  expect(within(people).getAllByRole("option")).toHaveLength(5);
  const deals = screen.getByRole("group", { name: "Deals" });
  expect(within(deals).getByRole("option")).toHaveTextContent(/North depot.*Harbor Co.*Proposal/);
  expect(screen.queryByRole("group", { name: /Organizations/ })).not.toBeInTheDocument();
});

test("arrow keys and Enter open a result and clear the box", async () => {
  const box = openWith({
    "GET /search?q=north": found({ organizations: northwind, deals: northDeal }),
    "GET /deals/8": fails(404),
  });
  await userEvent.type(box, "north");
  expect(await screen.findByRole("option", { name: "Northwind Ltd" })).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getByRole("option", { name: /North depot/ })).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");

  expect(await screen.findByRole("heading", { name: "No such deal" })).toBeInTheDocument();
  expect(box).toHaveValue("");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("a click opens a result", async () => {
  const box = openWith({
    "GET /search?q=north": found({ organizations: northwind }),
    "GET /organizations/1": fails(404),
  });
  await userEvent.type(box, "north");
  await userEvent.click(await screen.findByRole("option", { name: "Northwind Ltd" }));
  expect(await screen.findByRole("heading", { name: "No such organization" })).toBeInTheDocument();
});

test("Escape or leaving the box closes the list and keeps the text", async () => {
  const box = openWith({ "GET /search?q=north": found({ organizations: northwind }) });
  await userEvent.type(box, "north");
  await screen.findByRole("option");
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
  expect(box).toHaveValue("north");

  await userEvent.click(box);
  expect(await screen.findByRole("option")).toBeInTheDocument();
  await userEvent.tab();
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
});

test("Enter never opens a result for an earlier text", async () => {
  const box = openWith({
    "GET /search?q=north": found({ organizations: northwind }),
    "GET /search?q=northz": found({}),
  });
  await userEvent.type(box, "north");
  await screen.findByRole("option");
  await userEvent.keyboard("z{Enter}");
  expect(screen.getByRole("heading", { name: "Contacts" })).toBeInTheDocument();
  expect(await screen.findByText('Nothing found for "northz"')).toBeInTheDocument();
});

test("a failed search says so, and isn't shown as nothing found", async () => {
  const box = openWith({ "GET /search?q=north": fails(500) });
  await userEvent.type(box, "north");
  await waitFor(() => expect(screen.getByText(/Couldn't search/)).toHaveRole("alert"));
  expect(screen.queryByText(/Nothing found/)).not.toBeInTheDocument();
});

test("spaces alone search for nothing", async () => {
  const box = openWith({});
  await userEvent.type(box, "  ");
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(searches()).toEqual([]);
});
