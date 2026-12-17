// The shapes the API returns. Shared because the pages link records of every kind.
import type { Stage, Status } from "./lib/stages";

export type Organization = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
};

export type Contact = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
};

export type Deal = {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string | null;
  position: number;
  late: boolean;
  expected_cents: number;
};

export type ActivityType = "note" | "call" | "email" | "stage_change";

export type Activity = {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  overdue: boolean;
};

export type OrganizationDetail = Organization & { contacts: Contact[]; deals: Deal[]; timeline: Activity[] };
export type ContactDetail = Contact & { deals: Deal[]; timeline: Activity[] };
export type DealDetail = Deal & { timeline: Activity[] };
