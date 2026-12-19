import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fails, renderApp, stubApi } from "../../test/app";
import { aContact, aDeal, anActivity } from "../../test/records";

const call = anActivity({ follow_up_date: "2026-06-12", overdue: true });

function onDealPage(extra: Record<string, unknown> = {}) {
  const sent = stubApi({
    "GET /deals/8": { ...aDeal(), timeline: [call] },
    "GET /deals": [aDeal()],
    "GET /contacts": [aContact()],
    "GET /organizations": [],
    ...extra,
  });
  renderApp("/deals/8");
  return sent;
}

test("logging from a deal starts in Description with the deal filled in (R29)", async () => {
  const sent = onDealPage({ "POST /activities": anActivity({ id: 21 }) });
  await userEvent.click(await screen.findByRole("button", { name: "Log activity" }));
  const dialog = await screen.findByRole("dialog", { name: "Log activity" });
  expect(within(dialog).getByLabelText("Description")).toHaveFocus();
  await waitFor(() => expect(within(dialog).getByLabelText("Deal")).toHaveDisplayValue("ERP integration"));
  await userEvent.keyboard("Left a message");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Activity logged")).toBeInTheDocument();
  expect(sent[0].body).toMatchObject({ type: "call", deal_id: 8, contact_id: null, description: "Left a message" });
});

test("editing keeps the activity's own time, and a follow-up can be marked done", async () => {
  const sent = onDealPage({ "PUT /activities/20": call });
  await userEvent.click(await screen.findByRole("button", { name: "Edit Talked about pricing" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit activity" });
  await userEvent.click(within(dialog).getByLabelText("Follow-up done"));
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Activity saved")).toBeInTheDocument();
  expect(sent[0].body).toMatchObject({ occurred_at: "2026-06-10T09:30:15Z", done: true, version: 1 });
});

test("each entry says who added it, and when on the user's own clock (R28, R65)", async () => {
  onDealPage({ "GET /deals/8": { ...aDeal(), timeline: [{ ...call, created_by_name: "Maya Chen" }] } });
  const entry = await screen.findByTestId("timeline-entry");
  expect(entry).toHaveTextContent("by Maya Chen");
  expect(entry).toHaveTextContent("05:30");
});

test("a year that isn't four digits is pointed out, not saved (R16)", async () => {
  const sent = onDealPage();
  await userEvent.click(await screen.findByRole("button", { name: "Edit Talked about pricing" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Follow-up date"), { target: { value: "0026-06-12" } });
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await within(dialog).findByText("Enter the year with four digits, such as 2027")).toBeInTheDocument();
  expect(sent).toEqual([]);
});

test("ticking a follow-up saves it, and a failure says so", async () => {
  const routes = { "PATCH /activities/20/done": fails(500) as unknown };
  const sent = onDealPage(routes);
  expect(await screen.findByText("Overdue")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("checkbox", { name: "Done: Talked about pricing" }));
  expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
  expect(sent[0].body).toEqual({ done: true });
});

test("deleting an activity asks first (R17)", async () => {
  const sent = onDealPage({ "DELETE /activities/20": { status: 204 } });
  await userEvent.click(await screen.findByRole("button", { name: "Delete Talked about pricing" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByText(`Delete "Talked about pricing"? This can't be undone.`)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
  expect(sent).toHaveLength(1);
});
