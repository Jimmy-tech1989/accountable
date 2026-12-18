// Stages, statuses and their colors (spec concern 2), and the late and overdue rules (R14, R15).

export const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: readonly Stage[] = ["new", "qualified", "proposal", "negotiation"];

export const STAGE_NAMES: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

/** R11. */
export const USUAL_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 20,
  proposal: 40,
  negotiation: 70,
  won: 100,
  lost: 0,
};

/** Each stage's color as a CSS variable. Open stages follow the brand order; Won has its own color, Lost is Raspberry. */
export const STAGE_COLORS: Record<Stage, { solid: string; tint: string; text: string; onSolid: string }> = {
  new: {
    solid: "var(--sea-green)",
    tint: "var(--sea-green-tint)",
    text: "var(--sea-green-ink)",
    onSolid: "var(--midnight)",
  },
  qualified: {
    solid: "var(--marigold)",
    tint: "var(--marigold-tint)",
    text: "var(--marigold-ink)",
    onSolid: "var(--midnight)",
  },
  proposal: { solid: "var(--coral)", tint: "var(--coral-tint)", text: "var(--coral-ink)", onSolid: "var(--midnight)" },
  negotiation: {
    solid: "var(--cerulean)",
    tint: "var(--cerulean-tint)",
    text: "var(--cerulean-ink)",
    onSolid: "var(--white)",
  },
  won: { solid: "var(--won)", tint: "var(--ink-tint)", text: "var(--ink)", onSolid: "var(--on-won)" },
  lost: {
    solid: "var(--raspberry)",
    tint: "var(--raspberry-tint)",
    text: "var(--raspberry-ink)",
    onSolid: "var(--white)",
  },
};

export const STATUSES = ["lead", "qualified", "customer"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_NAMES: Record<Status, string> = { lead: "Lead", qualified: "Qualified", customer: "Customer" };

/** Customer Sea Green, lead Marigold, qualified Cerulean, as filled tags. */
export const STATUS_COLORS: Record<Status, { solid: string; onSolid: string }> = {
  lead: { solid: "var(--marigold)", onSolid: "var(--midnight)" },
  qualified: { solid: "var(--cerulean)", onSolid: "var(--white)" },
  customer: { solid: "var(--sea-green)", onSolid: "var(--midnight)" },
};

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function dayOf(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
}

/** R14: open, with a close date before today. */
export function isLate(stage: Stage, closeDate: string | null, today: Date = new Date()): boolean {
  return isOpen(stage) && !!closeDate && dayOf(closeDate) < startOfDay(today);
}

/** R15: not done and its date is before today. */
export function isOverdue(followUpDate: string | null, done: boolean, today: Date = new Date()): boolean {
  return !!followUpDate && !done && dayOf(followUpDate) < startOfDay(today);
}
