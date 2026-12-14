// Shared sample data for the three mockups. "Today" is 2026-12-14.
const TODAY = "2026-12-14";

const STAGES = [
  { key: "new", name: "New", p: 10, color: "#06D6A0", ink: "#073B4C" },
  { key: "qualified", name: "Qualified", p: 20, color: "#FFC145", ink: "#073B4C" },
  { key: "proposal", name: "Proposal", p: 40, color: "#F78C6B", ink: "#073B4C" },
  { key: "negotiation", name: "Negotiation", p: 70, color: "#118AB2", ink: "#FFFFFF" },
  { key: "won", name: "Won", p: 100, color: "#073B4C", ink: "#FFFFFF" },
  { key: "lost", name: "Lost", p: 0, color: "#EF476F", ink: "#FFFFFF" },
];
const OPEN = ["new", "qualified", "proposal", "negotiation"];

const DEALS = [
  ["Fleet telematics pilot", "Harbor Freightways", 32000, "new", "2027-02-20"],
  ["Website rebuild", "Larkspur Dental Group", 18500, "new", "2027-01-30"],
  ["POS rollout, 12 stores", "Brightmill Bakeries", 54000, "new", "2027-03-15"],
  ["Annual support plan", "Kestrel Legal", 12000, "new", "2026-12-05"],
  ["Warehouse scanners", "Northgate Supply", 27500, "new", "2027-02-10"],
  ["Staff training days", "Oakridge Clinics", 9800, "new", "2027-01-22"],
  ["Cloud backup migration", "Kestrel Legal", 41000, "qualified", "2027-01-31"],
  ["Route planning licences", "Harbor Freightways", 36000, "qualified", "2027-02-14"],
  ["Patient portal", "Oakridge Clinics", 68000, "qualified", "2026-12-01"],
  ["Loyalty app", "Brightmill Bakeries", 29500, "qualified", "2027-01-18"],
  ["Energy monitoring", "Summit Plastics", 44000, "qualified", "2027-03-01"],
  ["ERP integration", "Summit Plastics", 96000, "proposal", "2027-01-15"],
  ["Inventory sync", "Northgate Supply", 58000, "proposal", "2026-12-28"],
  ["Practice management suite", "Larkspur Dental Group", 47500, "proposal", "2026-12-10"],
  ["Data warehouse", "Tidewater Credit Union", 72000, "proposal", "2027-02-05"],
  ["Branch kiosks", "Tidewater Credit Union", 84000, "negotiation", "2026-12-20"],
  ["Three-year service contract", "Summit Plastics", 61000, "negotiation", "2026-11-28"],
  ["Compliance reporting", "Kestrel Legal", 39000, "negotiation", "2026-12-31"],
  ["Store Wi-Fi upgrade", "Brightmill Bakeries", 38000, "won", "2026-12-09"],
  ["Telehealth add-on", "Oakridge Clinics", 26000, "won", "2026-12-03"],
  ["Driver app", "Harbor Freightways", 52000, "won", "2026-11-21"],
  ["Records digitisation", "Tidewater Credit Union", 45000, "lost", "2026-11-30"],
  ["Kiosk hardware", "Northgate Supply", 22000, "lost", "2026-10-14"],
].map(([name, org, value, stage, close]) => {
  const p = STAGES.find((s) => s.key === stage).p;
  return { name, org, value, stage, close, p, late: OPEN.includes(stage) && close < TODAY };
});

// Last 12 months, including December 2026.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WON_REVENUE = [38000, 52000, 41000, 67000, 58000, 74000, 49000, 81000, 72000, 96000, 88000, 64000];
const WON_COUNT = [2, 3, 2, 4, 3, 4, 3, 5, 4, 6, 5, 2];

const FOLLOW_UPS = [
  { text: "Call about kiosk pricing", who: "Dana Whitfield", deal: "Branch kiosks", date: "2026-12-08" },
  { text: "Send revised proposal", who: "Ana Ruiz", deal: "Practice management suite", date: "2026-12-10" },
  { text: "Check budget sign-off", who: "Marcus Lee", deal: "Three-year service contract", date: "2026-12-11" },
  { text: "Email the ERP case study", who: "Priya Shah", deal: "ERP integration", date: "2026-12-12" },
  { text: "Confirm demo date", who: "Grace Muller", deal: "Patient portal", date: "2026-12-13" },
  { text: "Book on-site visit", who: "Priya Shah", deal: "ERP integration", date: "2026-12-15" },
  { text: "Agree backup scope", who: "Tom Okafor", deal: "Cloud backup migration", date: "2026-12-16" },
  { text: "Send contract draft", who: "Elena Novak", deal: "Compliance reporting", date: "2026-12-18" },
  { text: "Intro call with ops lead", who: "Sam Carter", deal: "Fleet telematics pilot", date: "2026-12-19" },
].map((f) => ({ ...f, overdue: f.date < TODAY }));

const ACTIVITY = [
  { type: "stage", text: "Moved from Proposal to Negotiation", link: "Branch kiosks", when: "Today, 10:42" },
  { type: "call", text: "Wants 14 kiosks, not 12. Sending new figures.", link: "Dana Whitfield", when: "Today, 10:30" },
  { type: "email", text: "Signed order form received", link: "Store Wi-Fi upgrade", when: "9 Dec, 16:05" },
  { type: "stage", text: "Moved from Negotiation to Won", link: "Store Wi-Fi upgrade", when: "9 Dec, 16:04" },
  { type: "note", text: "IT lead is away until the 13th", link: "Patient portal", when: "8 Dec, 14:20" },
  { type: "call", text: "Asked for two ERP references", link: "Priya Shah", when: "8 Dec, 09:15" },
];

// Figures
const sum = (a) => a.reduce((x, y) => x + y, 0);
const inStage = (k) => DEALS.filter((d) => d.stage === k);
const stageTotals = (k) => {
  const ds = inStage(k);
  return { count: ds.length, value: sum(ds.map((d) => d.value)), expected: sum(ds.map((d) => (d.value * d.p) / 100)) };
};
const openDeals = DEALS.filter((d) => OPEN.includes(d.stage));
const FIG = {
  openValue: sum(openDeals.map((d) => d.value)),
  openExpected: sum(openDeals.map((d) => (d.value * d.p) / 100)),
  openCount: openDeals.length,
  wonThisMonth: WON_REVENUE[11],
  wonCountThisMonth: WON_COUNT[11],
  overdue: FOLLOW_UPS.filter((f) => f.overdue).length,
  wonYear: sum(WON_REVENUE),
};
// Funnel: value reaching each stage = open deals at that stage or later, plus won over 12 months.
const FUNNEL = (() => {
  let acc = FIG.wonYear;
  const out = [{ name: "Won", value: acc, color: "#073B4C" }];
  [...OPEN].reverse().forEach((k) => {
    acc += stageTotals(k).value;
    const s = STAGES.find((x) => x.key === k);
    out.unshift({ name: s.name, value: acc, color: s.color });
  });
  return out;
})();

const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const usdk = (n) => "$" + (n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : Math.round(n / 1000) + "k");
const fmtDate = (iso) => {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

// Simple SVG helpers
function points(values, w, h, pad, max) {
  const m = max || Math.max(...values);
  return values.map((v, i) => [pad + (i * (w - 2 * pad)) / (values.length - 1), h - pad - (v / m) * (h - 2 * pad)]);
}
function smoothPath(pts) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}
