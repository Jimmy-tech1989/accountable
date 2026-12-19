// The shapes the API returns. Shared because the pages link records of every kind.
import type { Stage, Status } from "./lib/stages";

/** R57, R67: who added and last changed a record, and the version a save sends back. Times are in UTC. */
export type Tracked = {
  version: number;
  created_at: string;
  created_by_name: string;
  updated_at: string;
  updated_by_name: string;
};

/** What a refused save says: someone changed the record since the form opened (R67). */
export type Conflict<Row extends Tracked = Tracked> = {
  message: string;
  changed_by: string;
  changed_at: string;
  current: Row;
};

export type Organization = Tracked & {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
};

export type Contact = Tracked & {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
};

export type Deal = Tracked & {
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

export type Activity = Tracked & {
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

/** The signed-in person, from GET /me. */
export type Me = { name: string; initials: string; email: string };

/** What the top bar's search finds. Organizations have only a name, and only deals have a stage. */
export type SearchResult = { id: number; name: string; organization_name?: string | null; stage?: Stage };
export type SearchGroup = { found: number; results: SearchResult[] };
export type SearchResults = Record<"organizations" | "contacts" | "deals", SearchGroup>;
