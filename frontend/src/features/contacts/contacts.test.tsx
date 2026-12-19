import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fails, renderApp, stubApi } from "../../test/app";
import { aContact, aDeal, anActivity, anOrganization } from "../../test/records";

const ada = aContact();
const bo = aContact({ id: 4, name: "Bo Chen", status: "customer", organization_id: null, organization_name: null });
const lists = { "GET /contacts": [ada, bo], "GET /organizations": [anOrganization()], "GET /deals": [aDeal()] };

test("the status filter shows its count and only those contacts (R23)", async () => {
  stubApi(lists);
  renderApp("/contacts");
  await screen.findByText("Ada Lane");
  await userEvent.click(screen.getByRole("button", { name: "Customer 1" }));
  expect(screen.queryByText("Ada Lane")).not.toBeInTheDocument();
  expect(screen.getByText("Bo Chen")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Qualified 0" }));
  expect(screen.getByText("No qualified contacts yet.")).toBeInTheDocument();
});

test("adding a contact starts in the Name field and saves what was typed", async () => {
  const sent = stubApi({ ...lists, "POST /contacts": aContact({ id: 5 }) });
  renderApp("/contacts");
  await screen.findByText("Ada Lane");
  await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
  const dialog = await screen.findByRole("dialog", { name: "Add contact" });
  expect(within(dialog).getByLabelText("Name")).toHaveFocus();
  await userEvent.keyboard("Cy Young");
  await userEvent.selectOptions(within(dialog).getByLabelText("Organization"), "Northwind Ltd");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Contact saved")).toBeInTheDocument();
  expect(sent[0]).toMatchObject({
    method: "POST",
    path: "/contacts",
    body: { name: "Cy Young", email: null, organization_id: 1, status: "lead" },
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("the backend's complaint shows on its field and the form stays open (R16)", async () => {
  stubApi({ ...lists, "PUT /contacts/3": fails(422, [{ field: "email", msg: "Email must be an address" }]) });
  renderApp("/contacts");
  await userEvent.click(await screen.findByRole("button", { name: "Edit Ada Lane" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit contact" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Email must be an address");
  expect(within(dialog).getByLabelText("Email")).toBeInvalid();
});

test("a form closed without saving forgets what was typed", async () => {
  stubApi(lists);
  renderApp("/contacts");
  await screen.findByText("Ada Lane");
  await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
  await userEvent.type(await screen.findByLabelText("Name"), "Half typed");
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
  expect(await screen.findByLabelText("Name")).toHaveValue("");
});

test("deleting says what goes with the contact, then deletes it (R17)", async () => {
  const sent = stubApi({
    ...lists,
    "GET /contacts/3/delete-impact": { name: "Ada Lane", activities: 2, deals: 1 },
    "DELETE /contacts/3": { status: 204 },
  });
  renderApp("/contacts");
  await userEvent.click(await screen.findByRole("button", { name: "Delete Ada Lane" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(await within(dialog).findByText(/2 activities will be deleted too/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Contact deleted")).toBeInTheDocument();
  expect(sent).toEqual([{ method: "DELETE", path: "/contacts/3", body: undefined }]);
});

test("the contact page shows the facts, deals and timeline (R26)", async () => {
  stubApi({
    ...lists,
    "GET /contacts/3": {
      ...ada,
      deals: [aDeal({ late: true })],
      timeline: [anActivity({ description: "Sent the proposal" })],
    },
  });
  renderApp("/contacts/3");
  expect(await screen.findByRole("heading", { name: /Ada Lane/ })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Northwind Ltd" })).toHaveAttribute("href", "/organizations/1");
  expect(screen.getByRole("link", { name: "ada@example.com" })).toHaveAttribute("href", "mailto:ada@example.com");
  expect(screen.getAllByRole("link", { name: "ERP integration" })[0]).toHaveAttribute("href", "/deals/8");
  expect(screen.getByText("Late")).toBeInTheDocument();
  expect(screen.getByText("Sent the proposal")).toBeInTheDocument();
  expect(screen.getByText(/^Added by Ed Donner/)).toBeInTheDocument();
});

test("empty facts say Not set, and deleting from the page goes back to the list", async () => {
  const routes: Record<string, unknown> = {
    ...lists,
    "GET /contacts/4": { ...bo, email: null, phone: null, job_title: null, deals: [], timeline: [] },
    "GET /contacts/4/delete-impact": { name: "Bo Chen", activities: 0, deals: 0 },
    "DELETE /contacts/4": { status: 204 },
  };
  stubApi(routes);
  renderApp("/contacts/4");
  expect(await screen.findAllByText("Not set")).toHaveLength(4);
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  const confirm = within(dialog).getByRole("button", { name: "Delete" });
  await waitFor(() => expect(confirm).toBeEnabled());
  await userEvent.click(confirm);
  expect(await screen.findByRole("heading", { name: "Contacts" })).toBeInTheDocument();
});
