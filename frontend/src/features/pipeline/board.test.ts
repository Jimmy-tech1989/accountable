import type { Deal } from "../../types";
import { columnTotals, moveCard, openTotals, toColumns } from "./board";

const today = new Date(2026, 5, 15);

function deal(id: number, stage: Deal["stage"], position: number, value: number, probability: number): Deal {
  return {
    id,
    name: `D${id}`,
    stage,
    position,
    value_cents: value,
    probability,
    close_date: "2026-09-01",
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    late: false,
    expected_cents: Math.floor((value * probability + 50) / 100),
  };
}

const deals: Deal[] = [
  deal(1, "new", 0, 1000_00, 10),
  deal(2, "new", 1, 2000_00, 10),
  deal(3, "new", 2, 3000_00, 15),
  deal(4, "proposal", 0, 4000_00, 40),
  deal(5, "proposal", 1, 5000_00, 40),
  deal(6, "won", 0, 9000_00, 100),
  deal(7, "lost", 0, 8000_00, 0),
];

test("moving a card within a column, higher and lower", () => {
  expect(toColumns(moveCard(deals, 3, "new", 0, today)).new).toEqual([3, 1, 2]);
  expect(toColumns(moveCard(deals, 1, "new", 2, today)).new).toEqual([2, 3, 1]);
  expect(toColumns(moveCard(deals, 1, "new", 99, today)).new).toEqual([2, 3, 1]);
});

test("moving a card across columns gives the right order and renumbers", () => {
  const moved = moveCard(deals, 2, "proposal", 1, today);
  const columns = toColumns(moved);
  expect(columns.new).toEqual([1, 3]);
  expect(columns.proposal).toEqual([4, 2, 5]);
  expect(
    moved
      .filter((d) => d.stage === "proposal")
      .map((d) => d.position)
      .sort(),
  ).toEqual([0, 1, 2]);
  expect(toColumns(moveCard(deals, 1, "negotiation", 0, today)).negotiation).toEqual([1]);
});

test("a card that changes stage takes the new stage's probability, and Won sets today's close date", () => {
  const toProposal = moveCard(deals, 3, "proposal", 0, today).find((d) => d.id === 3)!;
  expect(toProposal.probability).toBe(40);
  expect(toProposal.expected_cents).toBe(1200_00);
  const kept = moveCard(deals, 3, "new", 0, today).find((d) => d.id === 3)!;
  expect(kept.probability).toBe(15);
  const won = moveCard(deals, 5, "won", 0, today).find((d) => d.id === 5)!;
  expect(won.probability).toBe(100);
  expect(won.close_date).toBe("2026-06-15");
});

test("column totals and expected revenue, before and after a move (R32)", () => {
  expect(columnTotals(deals, "new")).toEqual({
    count: 3,
    valueCents: 6000_00,
    expectedCents: 100_00 + 200_00 + 450_00,
  });
  const moved = moveCard(deals, 3, "proposal", 0, today);
  expect(columnTotals(moved, "new")).toEqual({ count: 2, valueCents: 3000_00, expectedCents: 300_00 });
  expect(columnTotals(moved, "proposal")).toEqual({
    count: 3,
    valueCents: 12000_00,
    expectedCents: 1200_00 + 1600_00 + 2000_00,
  });
});

test("the board's open totals leave out Won and Lost", () => {
  expect(openTotals(deals)).toEqual({
    count: 5,
    valueCents: 15000_00,
    expectedCents: 100_00 + 200_00 + 450_00 + 1600_00 + 2000_00,
  });
  const won = moveCard(deals, 5, "won", 0, today);
  expect(openTotals(won)).toEqual({
    count: 4,
    valueCents: 10000_00,
    expectedCents: 100_00 + 200_00 + 450_00 + 1600_00,
  });
  const reopened = moveCard(deals, 7, "new", 0, today);
  expect(openTotals(reopened).valueCents).toBe(23000_00);
});
