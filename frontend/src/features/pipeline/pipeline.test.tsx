import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fails, renderApp, stubApi } from "../../test/app";
import { aDeal } from "../../test/records";

const erp = aDeal();
const fleet = aDeal({ id: 9, name: "Fleet pilot", stage: "new", probability: 10, late: true, organization_name: null });
const won = aDeal({ id: 10, name: "Old win", stage: "won", probability: 100 });
const lists = { "GET /deals": [erp, fleet, won], "GET /contacts": [], "GET /organizations": [] };

test("cards sit in their columns, and the totals count open deals only (R30, R32)", async () => {
  stubApi(lists);
  renderApp("/pipeline");
  const column = await screen.findByTestId("column-new");
  expect(within(column).getByTestId("deal-card")).toHaveTextContent("Fleet pilot");
  expect(within(column).getByText("Late")).toBeInTheDocument();
  expect(within(column).getByTestId("column-expected")).toHaveTextContent("expected $1,000");
  expect(screen.getByTestId("open-count")).toHaveTextContent("2");
  expect(screen.getByTestId("open-value")).toHaveTextContent("$20,000");
  expect(within(screen.getByTestId("column-lost")).getByText("No deals at this stage")).toBeInTheDocument();
});

test("a card's link opens the deal", async () => {
  stubApi({ ...lists, "GET /deals/8": { ...erp, timeline: [] } });
  renderApp("/pipeline");
  await userEvent.click(await screen.findByRole("link", { name: "ERP integration" }));
  expect(await screen.findByText("Newest first, with each change of stage")).toBeInTheDocument();
});

test("Add deal in a column starts at that stage (R33)", async () => {
  stubApi(lists);
  renderApp("/pipeline");
  await userEvent.click(await screen.findByRole("button", { name: "Add deal to Negotiation" }));
  expect(await screen.findByLabelText("Stage")).toHaveDisplayValue("Negotiation");
  expect(screen.getByLabelText("Probability of close (%)")).toHaveValue("70");
});

test("a failed load says so", async () => {
  stubApi({ ...lists, "GET /deals": fails(500) });
  renderApp("/pipeline");
  expect(await screen.findByText("Couldn't load the pipeline.")).toBeInTheDocument();
});

/** jsdom has no layout, so give each card and column a place: columns side by side, cards stacked. */
function layOutBoard() {
  const stages = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const column = this.closest("[data-testid^=column-]");
    const left = column ? stages.indexOf(column.getAttribute("data-testid")!.replace("column-", "")) * 200 : 0;
    const isCard = this.getAttribute("aria-roledescription") === "sortable";
    return isCard ? new DOMRect(left, 100, 180, 80) : new DOMRect(left, 0, 180, 600);
  });
}

describe("moving a card with the keyboard (R34)", () => {
  afterEach(() => vi.restoreAllMocks());

  async function moveFleetRight() {
    layOutBoard();
    (await screen.findByRole("button", { name: /^Fleet pilot/ })).focus();
    await userEvent.keyboard("[Space]");
    await screen.findByTestId("dragged-card");
    await userEvent.keyboard("[ArrowRight]");
    await waitFor(() =>
      expect(within(screen.getByTestId("column-qualified")).getByTestId("deal-card")).toBeInTheDocument(),
    );
    await userEvent.keyboard("[Space]");
  }

  test("saves the move and shows the backend's board", async () => {
    const moved = { ...fleet, stage: "qualified" as const, probability: 20 };
    const sent = stubApi({ ...lists, "POST /deals/9/move": [erp, moved, won] });
    renderApp("/pipeline");
    await moveFleetRight();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].body).toEqual({ stage: "qualified", position: 0 });
    expect(within(screen.getByTestId("column-qualified")).getByTestId("deal-card")).toHaveTextContent("20%");
  });

  test("puts the card back when the save fails", async () => {
    stubApi({ ...lists, "POST /deals/9/move": fails(500) });
    renderApp("/pipeline");
    await moveFleetRight();
    expect(await screen.findByText(/Couldn't move the deal, so it's back where it was/)).toBeInTheDocument();
    expect(within(screen.getByTestId("column-new")).getByTestId("deal-card")).toHaveTextContent("Fleet pilot");
  });
});
