// Money, percentages and dates, formatted the same way everywhere (R46).

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** "$48,500" for table cells under a heading that names the currency. Cents show only when there are some. */
export function money(cents: number): string {
  const whole = cents % 100 === 0;
  return whole ? dollars.format(cents / 100) : dollars.format(cents / 100).replace(/(\.\d)$/, "$10");
}

/** "$48,500 USD" for headline figures. */
export function moneyUsd(cents: number): string {
  return `${money(cents)} USD`;
}

/** Whole dollars, for expected revenue and totals: "$19,400". */
export function moneyRounded(cents: number): string {
  return dollars.format(Math.round(cents / 100));
}

/** "$1.61M", "$964k", "$800" for small chart labels. */
export function moneyShort(cents: number): string {
  const value = cents / 100;
  if (Math.abs(value) >= 1_000_000) return `$${trim((value / 1_000_000).toFixed(2))}M`;
  if (Math.abs(value) >= 1_000) return `$${trim((value / 1_000).toFixed(value >= 100_000 ? 0 : 1))}k`;
  return `$${Math.round(value)}`;
}

function trim(text: string): string {
  return text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text;
}

/** Value times probability, rounded half up to whole cents (the backend's rule). */
export function expectedCents(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

export function percent(value: number): string {
  return `${value}%`;
}

/** Parse "2026-12-17" as a local date, never shifted by time zone. */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "2026-12-17" for a local date. */
export function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "20 Feb 2027". */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = parseDate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "20 Feb" this year, "20 Feb 2027" in another year. */
export function shortDate(iso: string | null | undefined, today: Date = new Date()): string {
  if (!iso) return "";
  const d = parseDate(iso);
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === today.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** "Today, 10:42", "Yesterday, 16:05", "9 Dec, 16:05" or "9 Dec 2025, 16:05". */
export function dateTime(iso: string, today: Date = new Date()): string {
  const [day, time = "00:00"] = iso.split("T");
  const hhmm = time.slice(0, 5);
  const d = parseDate(day);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diffDays = Math.round((startOfToday.getTime() - d.getTime()) / 86_400_000);
  if (diffDays === 0) return `Today, ${hhmm}`;
  if (diffDays === 1) return `Yesterday, ${hhmm}`;
  return `${shortDate(day, today)}, ${hhmm}`;
}

/** The dashboard's date line: "Thursday, 17 December". */
export function dashboardDate(iso: string): string {
  const d = parseDate(iso);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${LONG_MONTHS[d.getMonth()]}`;
}

/** "Dec" for "2026-12". */
export function monthShort(yyyyMm: string): string {
  return MONTHS[Number(yyyyMm.slice(5, 7)) - 1];
}

/** "December" for "2026-12". */
export function monthLong(yyyyMm: string): string {
  return LONG_MONTHS[Number(yyyyMm.slice(5, 7)) - 1];
}

/** Dollars typed in a form ("48,500.50", "$1200") to whole cents, or null if it isn't a number. */
export function dollarsToCents(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, "").replace(/USD$/i, "");
  if (cleaned === "" || !/^-?\d*(\.\d{0,2})?$/.test(cleaned) || cleaned === "." || cleaned === "-") return null;
  return Math.round(Number(cleaned) * 100);
}

/** Cents to the text a money field shows: "48500" or "48500.50". */
export function centsToDollarsText(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}
