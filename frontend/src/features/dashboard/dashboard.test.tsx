import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fails, renderApp, stubApi } from "../../test/app";
import { aDashboard, anActivity } from "../../test/records";

test("the headline figures and stages come from the data (R36, R38)", async () => {
  stubApi({ "GET /dashboard": aDashboard() });
  renderApp("/");
  expect(await screen.findByRole("heading", { name: "Monday, 15 June" })).toBeInTheDocument();
  expect(screen.getByTestId("fig-open-value")).toHaveTextContent("$10,000 USD");
  expect(screen.getByTestId("fig-won-count")).toHaveTextContent("2");
  expect(screen.getByText("Won in June")).toBeInTheDocument();
  expect(screen.getByTestId("pipeline-proposal")).toHaveTextContent("1 deal$10,000");
  expect(screen.getByTestId("pipeline-new")).toHaveTextContent("0 deals$0");
});

test("overdue follow-ups come before upcoming ones, with their links (R41)", async () => {
  const overdue = anActivity({ id: 1, description: "Chase", follow_up_date: "2026-06-12", overdue: true });
  const upcoming = anActivity({ id: 2, description: "Demo", follow_up_date: "2026-06-20", contact_id: null });
  stubApi({
    "GET /dashboard": aDashboard({ recent: [overdue], follow_ups: { overdue: [overdue], upcoming: [upcoming] } }),
    "PATCH /activities/1/done": { ...overdue, done: true },
  });
  renderApp("/");
  const [first, second] = await screen.findAllByTestId("follow-up");
  expect(first).toHaveTextContent("12Overdue");
  expect(within(first).getByRole("link", { name: "Ada Lane" })).toHaveAttribute("href", "/contacts/3");
  expect(second).toHaveTextContent("20Jun");
  expect(screen.getByTestId("recent-activity")).toHaveTextContent("Call: Chase");
  await userEvent.click(within(first).getByRole("checkbox", { name: "Done: Chase" }));
  expect(await screen.findByText("Follow-up done")).toBeInTheDocument();
});

test("follow-ups and recent activity say who added them, at the user's own time (R40, R41)", async () => {
  const demo = anActivity({ follow_up_date: "2026-06-20", created_by_name: "Maya Chen" });
  stubApi({ "GET /dashboard": aDashboard({ recent: [demo], follow_ups: { overdue: [], upcoming: [demo] } }) });
  renderApp("/");
  expect(await screen.findByTestId("follow-up")).toHaveTextContent("added by Maya Chen");
  // 09:30 in UTC.
  expect(screen.getByTestId("recent-activity")).toHaveTextContent(/05:30, by Maya Chen/);
});

test("empty lists say how to fill them (R47)", async () => {
  stubApi({ "GET /dashboard": aDashboard() });
  renderApp("/");
  expect(await screen.findByText(/No follow-ups\. Add a follow-up date/)).toBeInTheDocument();
  expect(screen.getByText(/Nothing logged yet/)).toBeInTheDocument();
});

test("a failed load says so", async () => {
  stubApi({ "GET /dashboard": fails(500) });
  renderApp("/");
  expect(await screen.findByText("Couldn't load the dashboard.")).toBeInTheDocument();
});
