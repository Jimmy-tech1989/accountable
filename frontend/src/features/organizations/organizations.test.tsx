import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fails, renderApp, stubApi } from "../../test/app";
import { aContact, aDeal, anActivity, anOrganization } from "../../test/records";
import { websiteHref } from "./OrganizationPage";

const northwind = anOrganization();

test("the table shows counts and open value (R22), and a row opens its page", async () => {
  stubApi({
    "GET /organizations": [northwind],
    "GET /organizations/1": { ...northwind, contacts: [], deals: [], timeline: [] },
  });
  renderApp("/organizations");
  expect(await screen.findByText("1 organization")).toBeInTheDocument();
  expect(screen.getByRole("cell", { name: "$48,500" })).toBeInTheDocument();
  await userEvent.click(screen.getByText("Northwind Ltd"));
  expect(await screen.findByText("No contacts yet. Add one from Contacts.")).toBeInTheDocument();
});

test("the page shows notes, website, contacts, deals and timeline (R25)", async () => {
  stubApi({
    "GET /organizations/1": {
      ...northwind,
      contacts: [aContact()],
      deals: [aDeal({ late: true })],
      timeline: [anActivity()],
    },
  });
  renderApp("/organizations/1");
  expect(await screen.findByText("Prefers email")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "northwind.example.com" })).toHaveAttribute(
    "href",
    "https://northwind.example.com",
  );
  expect(screen.getByText("$48,500 USD")).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "Ada Lane" })[0]).toHaveAttribute("href", "/contacts/3");
  expect(screen.getByText("Late")).toBeInTheDocument();
});

test("the page says who added it, and who last changed it only once it has changed (R57)", async () => {
  const page = { ...northwind, contacts: [], deals: [], timeline: [] };
  const routes: Record<string, unknown> = { "GET /organizations/1": page };
  stubApi(routes);
  const { unmount } = renderApp("/organizations/1");
  expect(await screen.findByText(/^Added by/)).toHaveTextContent("Added by Ed Donner, 1 Jun 2026");
  expect(screen.queryByText(/Last changed by/)).not.toBeInTheDocument();
  unmount();

  // Already 3 June in UTC, and still the 2nd in New York.
  const change = { version: 2, updated_by_name: "Maya Chen", updated_at: "2026-06-03T02:00:00Z" };
  routes["GET /organizations/1"] = { ...page, ...change };
  renderApp("/organizations/1");
  expect(await screen.findByText(/^Last changed by/)).toHaveTextContent("Last changed by Maya Chen, 2 Jun 2026");
  expect(screen.getByText(/^Added by/)).toHaveTextContent("Added by Ed Donner");
});

test("a website keeps its own http or https", () => {
  expect(websiteHref("http://example.com")).toBe("http://example.com");
  expect(websiteHref("example.com")).toBe("https://example.com");
});

test("editing saves the change; a failure is shown in the form", async () => {
  const routes: Record<string, unknown> = {
    "GET /organizations": [northwind],
    "PUT /organizations/1": fails(500),
  };
  const sent = stubApi(routes);
  renderApp("/organizations");
  await userEvent.click(await screen.findByRole("button", { name: "Edit Northwind Ltd" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
  const name = within(dialog).getByLabelText("Name");
  await userEvent.clear(name);
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await within(dialog).findByText("Name is required")).toBeInTheDocument();
  expect(sent).toEqual([]);

  await userEvent.type(name, "Northwind Group");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await within(dialog).findByText("Something went wrong. Please try again.")).toBeInTheDocument();

  routes["PUT /organizations/1"] = northwind;
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Organization saved")).toBeInTheDocument();
  expect(sent.at(-1)?.body).toMatchObject({ name: "Northwind Group", industry: "Retail" });
});

test("a delete that fails keeps the dialog open and says why", async () => {
  stubApi({
    "GET /organizations": [northwind],
    "GET /organizations/1/delete-impact": { name: "Northwind Ltd", contacts: 0, deals: 0 },
    "DELETE /organizations/1": fails(500),
  });
  renderApp("/organizations");
  await userEvent.click(await screen.findByRole("button", { name: "Delete Northwind Ltd" }));
  const dialog = await screen.findByRole("alertdialog");
  await within(dialog).findByText(/It has no contacts or deals/);
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Something went wrong.");
});
