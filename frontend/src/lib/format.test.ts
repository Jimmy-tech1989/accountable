import {
  dashboardDate,
  dateTime,
  dollarsToCents,
  expectedCents,
  formatDate,
  money,
  moneyRounded,
  moneyShort,
  moneyUsd,
  percent,
  shortDate,
} from "./format";

const today = new Date(2026, 11, 17, 15, 0); // Thursday 17 December 2026

describe("money (R46)", () => {
  test("cents to dollars with and without the currency", () => {
    expect(moneyUsd(4_850_000)).toBe("$48,500 USD");
    expect(money(4_850_000)).toBe("$48,500");
  });
  test("zero", () => {
    expect(money(0)).toBe("$0");
    expect(moneyUsd(0)).toBe("$0 USD");
  });
  test("large values", () => {
    expect(money(123_456_789_00)).toBe("$123,456,789");
  });
  test("cents show only when there are some", () => {
    expect(money(4_850_050)).toBe("$48,500.50");
    expect(money(4_850_005)).toBe("$48,500.05");
  });
  test("short labels for charts", () => {
    expect(moneyShort(161_000_000)).toBe("$1.61M");
    expect(moneyShort(96_400_000)).toBe("$964k");
    expect(moneyShort(4_250_000)).toBe("$42.5k");
    expect(moneyShort(80_000)).toBe("$800");
  });
});

test("expected revenue rounds half up to whole cents, then whole dollars on screen", () => {
  expect(expectedCents(4_850_000, 40)).toBe(1_940_000);
  expect(expectedCents(1, 50)).toBe(1);
  expect(expectedCents(1, 49)).toBe(0);
  expect(moneyRounded(expectedCents(3_333_33, 70))).toBe("$2,333");
});

test("percentages", () => {
  expect(percent(40)).toBe("40%");
});

describe("dates", () => {
  test("date display", () => {
    expect(formatDate("2027-02-20")).toBe("20 Feb 2027");
    expect(formatDate(null)).toBe("");
    expect(shortDate("2026-02-20", today)).toBe("20 Feb");
    expect(shortDate("2027-02-20", today)).toBe("20 Feb 2027");
  });
  test("date and time display", () => {
    expect(dateTime("2026-12-17T10:42:00", today)).toBe("Today, 10:42");
    expect(dateTime("2026-12-16T16:05:00", today)).toBe("Yesterday, 16:05");
    expect(dateTime("2026-12-09T16:05:00", today)).toBe("9 Dec, 16:05");
    expect(dateTime("2025-12-09T08:00:00", today)).toBe("9 Dec 2025, 08:00");
  });
  test("the dashboard's date line", () => {
    expect(dashboardDate("2026-12-17")).toBe("Thursday, 17 December");
    expect(dashboardDate("2026-12-14")).toBe("Monday, 14 December");
  });
});

test("typed dollars to cents", () => {
  expect(dollarsToCents("48,500")).toBe(4_850_000);
  expect(dollarsToCents("$1200.5")).toBe(120_050);
  expect(dollarsToCents("0")).toBe(0);
  expect(dollarsToCents("")).toBeNull();
  expect(dollarsToCents("lots")).toBeNull();
  expect(dollarsToCents("1.234")).toBeNull();
});
