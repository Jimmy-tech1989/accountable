import {
  dashboardDate,
  dateTime,
  dollarsToCents,
  expectedCents,
  formatDate,
  localToUtc,
  money,
  moneyRounded,
  moneyShort,
  moneyUsd,
  percent,
  shortDate,
  utcToLocal,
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
    const at = (local: string) => dateTime(localToUtc(local), today);
    expect(at("2026-12-17T10:42")).toBe("Today, 10:42");
    expect(at("2026-12-16T16:05")).toBe("Yesterday, 16:05");
    expect(at("2026-12-09T16:05")).toBe("9 Dec, 16:05");
    expect(at("2025-12-09T08:00")).toBe("9 Dec 2025, 08:00");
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

describe("UTC and local time (R65)", () => {
  afterEach(() => vi.unstubAllEnvs());

  test.each([
    // Either side of midnight, in both directions
    ["Pacific/Kiritimati", "2026-12-17T10:30:15Z", "2026-12-18T00:30:15"],
    ["Pacific/Pago_Pago", "2026-12-17T10:30:15Z", "2026-12-16T23:30:15"],
    // Before and after London's clocks go forward, then back
    ["Europe/London", "2026-03-29T00:59:00Z", "2026-03-29T00:59:00"],
    ["Europe/London", "2026-03-29T01:00:00Z", "2026-03-29T02:00:00"],
    ["Europe/London", "2026-10-25T02:30:00Z", "2026-10-25T02:30:00"],
  ])("%s: %s is %s", (zone, utc, local) => {
    vi.stubEnv("TZ", zone);
    expect(utcToLocal(utc)).toBe(local);
    expect(localToUtc(local)).toBe(utc);
  });

  test("a UTC time shows on its local day, and a plain date never moves", () => {
    vi.stubEnv("TZ", "Pacific/Kiritimati");
    expect(formatDate("2026-12-17T10:30:00Z")).toBe("18 Dec 2026");
    expect(formatDate("2026-12-17T10:30:00+00:00")).toBe("18 Dec 2026");
    expect(formatDate("2026-12-17")).toBe("17 Dec 2026");
    expect(dateTime("2026-12-17T10:30:00Z", new Date("2026-12-17T11:00:00Z"))).toBe("Today, 00:30");
  });
});
