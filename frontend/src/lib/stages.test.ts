import { isLate, isOverdue, OPEN_STAGES, STAGE_COLORS, STAGES, STATUS_COLORS, USUAL_PROBABILITY } from "./stages";

const today = new Date(2026, 5, 15, 18, 0);

test("stage order and open stages", () => {
  expect(STAGES).toEqual(["new", "qualified", "proposal", "negotiation", "won", "lost"]);
  expect(OPEN_STAGES).toEqual(["new", "qualified", "proposal", "negotiation"]);
});

test("usual probabilities (R11)", () => {
  expect(USUAL_PROBABILITY).toEqual({ new: 10, qualified: 20, proposal: 40, negotiation: 70, won: 100, lost: 0 });
});

test("colors follow concern 2", () => {
  expect(STAGE_COLORS.new.solid).toBe("var(--sea-green)");
  expect(STAGE_COLORS.qualified.solid).toBe("var(--marigold)");
  expect(STAGE_COLORS.proposal.solid).toBe("var(--coral)");
  expect(STAGE_COLORS.negotiation.solid).toBe("var(--cerulean)");
  expect(STAGE_COLORS.won.solid).toBe("var(--won)");
  expect(STAGE_COLORS.won.onSolid).toBe("var(--on-won)");
  expect(STAGE_COLORS.lost.solid).toBe("var(--raspberry)");
  expect(STATUS_COLORS.customer.solid).toBe("var(--sea-green)");
  expect(STATUS_COLORS.lead.solid).toBe("var(--marigold)");
  expect(STATUS_COLORS.qualified.solid).toBe("var(--cerulean)");
  // Small text never uses the bright Sea Green or Marigold on white.
  expect(STAGE_COLORS.new.text).toBe("var(--sea-green-ink)");
  expect(STAGE_COLORS.qualified.text).toBe("var(--marigold-ink)");
});

test("late deals (R14)", () => {
  expect(isLate("proposal", "2026-06-14", today)).toBe(true);
  expect(isLate("proposal", "2026-06-15", today)).toBe(false);
  expect(isLate("proposal", null, today)).toBe(false);
  expect(isLate("won", "2026-01-01", today)).toBe(false);
  expect(isLate("lost", "2026-01-01", today)).toBe(false);
});

test("overdue follow-ups (R15)", () => {
  expect(isOverdue("2026-06-14", false, today)).toBe(true);
  expect(isOverdue("2026-06-14", true, today)).toBe(false);
  expect(isOverdue("2026-06-15", false, today)).toBe(false);
  expect(isOverdue(null, false, today)).toBe(false);
});
