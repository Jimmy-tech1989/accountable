// Records as the API returns them, each with plain defaults a test can override.
import type { DashboardData } from "../features/dashboard/queries";
import type { Activity, Contact, Deal, Organization, Tracked } from "../types";

/** Added by Ed and never changed. */
const tracked: Tracked = {
  version: 1,
  created_at: "2026-06-01T08:00:00Z",
  created_by_name: "Ed Donner",
  updated_at: "2026-06-01T08:00:00Z",
  updated_by_name: "Ed Donner",
};

export function anOrganization(fields: Partial<Organization> = {}): Organization {
  return {
    ...tracked,
    id: 1,
    name: "Northwind Ltd",
    website: "northwind.example.com",
    industry: "Retail",
    notes: "Prefers email",
    contact_count: 2,
    open_deal_count: 1,
    open_value_cents: 48_500_00,
    ...fields,
  };
}

export function aContact(fields: Partial<Contact> = {}): Contact {
  return {
    ...tracked,
    id: 3,
    name: "Ada Lane",
    email: "ada@example.com",
    phone: "555 0100",
    job_title: "Buyer",
    organization_id: 1,
    organization_name: "Northwind Ltd",
    status: "lead",
    ...fields,
  };
}

export function aDeal(fields: Partial<Deal> = {}): Deal {
  return {
    ...tracked,
    id: 8,
    name: "ERP integration",
    organization_id: 1,
    organization_name: "Northwind Ltd",
    contact_id: 3,
    contact_name: "Ada Lane",
    stage: "proposal",
    value_cents: 10_000_00,
    probability: 55,
    close_date: "2099-01-15",
    position: 0,
    late: false,
    expected_cents: 5_500_00,
    ...fields,
  };
}

export function anActivity(fields: Partial<Activity> = {}): Activity {
  return {
    ...tracked,
    id: 20,
    type: "call",
    contact_id: 3,
    contact_name: "Ada Lane",
    deal_id: 8,
    deal_name: "ERP integration",
    description: "Talked about pricing",
    occurred_at: "2026-06-10T09:30:15Z",
    follow_up_date: null,
    done: false,
    overdue: false,
    ...fields,
  };
}

export function aDashboard(fields: Partial<DashboardData> = {}): DashboardData {
  return {
    today: "2026-06-15",
    headline: {
      open_value_cents: 10_000_00,
      open_expected_cents: 5_500_00,
      open_count: 1,
      won_this_month_cents: 7_000_00,
      won_this_month_count: 2,
      overdue_count: 1,
      won_12_months_cents: 9_000_00,
    },
    months: [
      { month: "2026-05", won_cents: 2_000_00, won_count: 1 },
      { month: "2026-06", won_cents: 7_000_00, won_count: 2 },
    ],
    pipeline: [
      { stage: "new", count: 0, value_cents: 0, expected_cents: 0 },
      { stage: "proposal", count: 1, value_cents: 10_000_00, expected_cents: 5_500_00 },
    ],
    funnel: [
      { stage: "new", count: 3, value_cents: 17_000_00 },
      { stage: "won", count: 2, value_cents: 7_000_00 },
    ],
    recent: [],
    follow_ups: { overdue: [], upcoming: [] },
    ...fields,
  };
}
