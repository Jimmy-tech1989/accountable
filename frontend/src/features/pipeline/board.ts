// The board's pure functions (R31, R32): moving a card, and the board and column totals.
// The pipeline page renders from these, so the screen and the totals always agree.
import { expectedCents, isoDate } from "../../lib/format";
import { isLate, OPEN_STAGES, STAGES, USUAL_PROBABILITY, type Stage } from "../../lib/stages";
import type { Deal } from "../../types";

/** Deal ids in each column, top to bottom. */
export type Columns = Record<Stage, number[]>;

export function toColumns(deals: Deal[]): Columns {
  const columns = Object.fromEntries(STAGES.map((s) => [s, [] as Deal[]])) as Record<Stage, Deal[]>;
  for (const deal of deals) columns[deal.stage].push(deal);
  return Object.fromEntries(
    STAGES.map((s) => [s, columns[s].sort((a, b) => a.position - b.position || a.id - b.id).map((d) => d.id)]),
  ) as Columns;
}

export function findColumn(columns: Columns, id: number): Stage | undefined {
  return STAGES.find((s) => columns[s].includes(id));
}

/** Columns with the card taken out of its column and put in `stage` at `index` (clamped). */
export function moveInColumns(columns: Columns, id: number, stage: Stage, index: number): Columns {
  const next = Object.fromEntries(STAGES.map((s) => [s, columns[s].filter((x) => x !== id)])) as Columns;
  const target = next[stage];
  const at = Math.max(0, Math.min(index, target.length));
  next[stage] = [...target.slice(0, at), id, ...target.slice(at)];
  return next;
}

/** A deal as it would be after moving to `stage`: the backend's rules (R11, R13). */
export function projectDeal(deal: Deal, stage: Stage, position: number, today: Date): Deal {
  if (stage === deal.stage) return { ...deal, position };
  const probability = USUAL_PROBABILITY[stage];
  const closeDate = stage === "won" || stage === "lost" ? isoDate(today) : deal.close_date;
  return {
    ...deal,
    stage,
    position,
    probability,
    close_date: closeDate,
    expected_cents: expectedCents(deal.value_cents, probability),
    late: isLate(stage, closeDate, today),
  };
}

/** Every deal laid out as the columns say, renumbered with no gaps. */
export function applyColumns(deals: Deal[], columns: Columns, today: Date = new Date()): Deal[] {
  const byId = new Map(deals.map((d) => [d.id, d]));
  return STAGES.flatMap((stage) =>
    columns[stage].flatMap((id, position) => {
      const deal = byId.get(id);
      return deal ? [projectDeal(deal, stage, position, today)] : [];
    }),
  );
}

/** Move one card and return every deal: what the cache shows before the save finishes. */
export function moveCard(deals: Deal[], id: number, stage: Stage, index: number, today: Date = new Date()): Deal[] {
  return applyColumns(deals, moveInColumns(toColumns(deals), id, stage, index), today);
}

export type Totals = { count: number; valueCents: number; expectedCents: number };

export function totals(deals: Deal[]): Totals {
  return {
    count: deals.length,
    valueCents: deals.reduce((sum, d) => sum + d.value_cents, 0),
    expectedCents: deals.reduce((sum, d) => sum + expectedCents(d.value_cents, d.probability), 0),
  };
}

export function columnTotals(deals: Deal[], stage: Stage): Totals {
  return totals(deals.filter((d) => d.stage === stage));
}

/** R32: the board's header counts open deals only, not Won or Lost. */
export function openTotals(deals: Deal[]): Totals {
  return totals(deals.filter((d) => OPEN_STAGES.includes(d.stage)));
}
