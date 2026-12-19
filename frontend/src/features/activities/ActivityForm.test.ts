import {
  activityDefaults,
  activitySchema,
  activityValues,
  pickerGroups,
  toActivityBody,
  type ActivityValues,
} from "./ActivityForm";
import { anActivity } from "../../test/records";
import type { Contact, Deal } from "../../types";

// The tests run in New York, five hours behind UTC in December.
const now = new Date(2026, 11, 17, 9, 5);
const startedAt = "2026-12-17T14:05:42Z";
const base: ActivityValues = { ...activityDefaults({ contactId: 3 }, now), description: "Called about pricing" };

function errors(values: Partial<ActivityValues>) {
  const result = activitySchema.safeParse({ ...base, ...values });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
}

test("needs a contact or a deal (R16)", () => {
  expect(errors({ contact_id: "", deal_id: "" })).toEqual({ contact_id: "Choose a contact or a deal, or both" });
  expect(errors({ contact_id: "", deal_id: "4" })).toEqual({});
  expect(errors({ contact_id: "3", deal_id: "4" })).toEqual({});
});

test("description and date are required", () => {
  expect(errors({ description: "  " })).toEqual({ description: "Description is required" });
  expect(errors({ date: "" })).toEqual({ date: "Date is required" });
});

test("logged from a contact page, the contact is filled in and the date is now (R29)", () => {
  const values = activityDefaults({ contactId: 3 }, now);
  expect(values.contact_id).toBe("3");
  expect(values.deal_id).toBe("");
  expect(values.date).toBe("2026-12-17");
  expect(values.time).toBe("09:05");
});

test("logged from a deal page, the deal is filled in", () => {
  const values = activityDefaults({ dealId: 8 }, now);
  expect(values.deal_id).toBe("8");
  expect(values.contact_id).toBe("");
});

test("the body sent to the backend", () => {
  expect(toActivityBody({ ...base, deal_id: "8", follow_up_date: "2026-12-20" }, startedAt)).toEqual({
    type: "call",
    contact_id: 3,
    deal_id: 8,
    description: "Called about pricing",
    occurred_at: startedAt,
    follow_up_date: "2026-12-20",
    done: false,
  });
});

test("from a contact, the deal picker lists that contact's deals first", () => {
  const contacts = [{ id: 3, name: "Ada", organization_id: 1, organization_name: "Org" }] as Contact[];
  const deals = [
    { id: 1, name: "Not hers", contact_id: 9 },
    { id: 2, name: "Hers", contact_id: 3 },
  ] as Deal[];
  const { dealGroups } = pickerGroups(contacts, deals, { contactId: 3 });
  expect(dealGroups[0]).toEqual({ label: "Ada's deals", options: [{ value: "2", label: "Hers" }] });
  expect(dealGroups[1].options).toEqual([{ value: "1", label: "Not hers" }]);
});

test("an activity's time is shown on the user's own clock, on the day it was there (R65)", () => {
  expect(activityValues(anActivity({ occurred_at: "2026-12-18T02:30:15Z" }))).toMatchObject({
    date: "2026-12-17",
    time: "21:30",
  });
});

test("an untouched time keeps its seconds, so the entry sorts after what came just before it", () => {
  const sentAt = (values: Partial<ActivityValues>) => toActivityBody({ ...base, ...values }, startedAt).occurred_at;
  expect(sentAt({})).toBe(startedAt);
  expect(sentAt({ time: "08:30" })).toBe("2026-12-17T13:30:00Z");
  expect(sentAt({ date: "2026-12-16" })).toBe("2026-12-16T14:05:00Z");
});

test("an untouched time in the hour that happens twice stays the one it was", () => {
  // 01:30 comes round twice on 1 November 2026: at 05:30 UTC and again at 06:30.
  for (const occurred_at of ["2026-11-01T05:30:15Z", "2026-11-01T06:30:15Z"]) {
    expect(toActivityBody(activityValues(anActivity({ occurred_at })), occurred_at).occurred_at).toBe(occurred_at);
  }
});

test("a cleared time means the moment the form started with, not midnight (concern 4)", () => {
  expect(toActivityBody({ ...base, time: "" }, startedAt).occurred_at).toBe(startedAt);
  expect(toActivityBody({ ...base, date: "2026-12-16", time: "" }, startedAt).occurred_at).toBe("2026-12-16T14:05:00Z");
});
