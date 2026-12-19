import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fails, renderApp, stubApi } from "../../test/app";
import { aContact, aDeal, anActivity, anOrganization } from "../../test/records";

const erp = aDeal();
const late = aDeal({ id: 9, name: "Fleet pilot", stage: "new", close_date: "2026-01-05", late: true });
const lists = {
  "GET /deals": [erp, late],
  "GET /contacts": [aContact(), aContact({ id: 4, name: "Bo Chen", organization_id: null })],
  "GET /organizations": [anOrganization()],
};

test("the table counts late deals, marks them, and sorts stages in pipeline order (R24)", async () => {
  stubApi(lists);
  renderApp("/deals");
  expect(await screen.findByText("2 deals, 1 running late")).toBeInTheDocument();
  expect(within(screen.getByRole("row", { name: /Fleet pilot/ })).getByText("Late")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Stage" }));
  expect(screen.getAllByRole("row")[1]).toHaveTextContent("Fleet pilot");
});

test("a new stage brings its usual probability until one is typed (R11, concern 6)", async () => {
  const sent = stubApi({ ...lists, "PUT /deals/8": erp });
  renderApp("/deals");
  await userEvent.click(await screen.findByRole("button", { name: "Edit ERP integration" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
  const stage = within(dialog).getByLabelText("Stage");
  const probability = within(dialog).getByLabelText("Probability of close (%)");
  await userEvent.selectOptions(stage, "Negotiation");
  expect(probability).toHaveValue("70");
  await userEvent.selectOptions(stage, "Proposal");
  expect(probability).toHaveValue("55");
  await userEvent.clear(probability);
  await userEvent.type(probability, "35");
  await userEvent.selectOptions(stage, "Negotiation");
  expect(probability).toHaveValue("35");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Deal saved")).toBeInTheDocument();
  expect(sent[0].body).toMatchObject({ stage: "negotiation", probability: 35, value_cents: 10_000_00 });
});

test("the organization's contacts come first, and the one picked stays picked (concern 8)", async () => {
  stubApi(lists);
  renderApp("/deals");
  await userEvent.click(await screen.findByRole("button", { name: "Add deal" }));
  const contact = await screen.findByLabelText("Main contact");
  await userEvent.selectOptions(contact, "Bo Chen");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Northwind Ltd");
  const group = within(contact).getByRole("group", { name: "At Northwind Ltd" });
  expect(within(group).getByRole("option", { name: "Ada Lane" })).toBeInTheDocument();
  expect(contact).toHaveDisplayValue("Bo Chen");
});

test("the backend's complaint about the value shows on the Value field", async () => {
  stubApi({ ...lists, "PUT /deals/8": fails(422, [{ field: "value_cents", msg: "Value must be in whole cents" }]) });
  renderApp("/deals");
  await userEvent.click(await screen.findByRole("button", { name: "Edit ERP integration" }));
  await userEvent.click(await screen.findByRole("button", { name: "Save" }));
  expect(await screen.findByText("Value must be in whole cents")).toBeInTheDocument();
  expect(screen.getByLabelText("Value")).toBeInvalid();
});

test("the deal page shows its figures, links and timeline (R27)", async () => {
  stubApi({
    ...lists,
    "GET /deals/8": {
      ...erp,
      version: 3,
      updated_by_name: "Maya Chen",
      timeline: [anActivity({ type: "stage_change", description: "Moved from New to Proposal", contact_id: null })],
    },
  });
  renderApp("/deals/8");
  expect(await screen.findByText("$10,000 USD")).toBeInTheDocument();
  expect(screen.getByText("55%")).toBeInTheDocument();
  expect(screen.getByText("15 Jan 2099")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ada Lane" })).toHaveAttribute("href", "/contacts/3");
  expect(screen.getByText("Moved from New to Proposal")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Edit Moved/ })).not.toBeInTheDocument();
  expect(screen.getByText(/^Added by Ed Donner/)).toBeInTheDocument();
  expect(screen.getByText(/^Last changed by Maya Chen/)).toBeInTheDocument();
});

test("a deal with nothing linked says Not set", async () => {
  stubApi({
    "GET /deals/9": { ...late, organization_id: null, contact_id: null, close_date: null, timeline: [] },
  });
  renderApp("/deals/9");
  expect(await screen.findAllByText("Not set")).toHaveLength(3);
});
