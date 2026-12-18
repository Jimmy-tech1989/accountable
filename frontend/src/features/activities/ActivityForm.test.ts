import { activityDefaults, activitySchema, pickerGroups, toActivityBody, type ActivityValues } from "./ActivityForm";
import type { Contact, Deal } from "../../types";

const now = new Date(2026, 11, 17, 9, 5);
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
  expect(toActivityBody({ ...base, deal_id: "8", follow_up_date: "2026-12-20" })).toEqual({
    type: "call",
    contact_id: 3,
    deal_id: 8,
    description: "Called about pricing",
    occurred_at: "2026-12-17T09:05:00",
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

test("an untouched time keeps its seconds, so the entry sorts after what came just before it", () => {
  const stamp = "2026-12-17T09:05:42";
  expect(toActivityBody(base, stamp).occurred_at).toBe(stamp);
  expect(toActivityBody({ ...base, time: "08:30" }, stamp).occurred_at).toBe("2026-12-17T08:30:00");
  expect(toActivityBody({ ...base, date: "2026-12-16" }, stamp).occurred_at).toBe("2026-12-16T09:05:00");
});

test("a cleared time means the moment the form started with, not midnight (concern 4)", () => {
  const stamp = "2026-12-17T09:05:42";
  expect(toActivityBody({ ...base, time: "" }, stamp).occurred_at).toBe(stamp);
  expect(toActivityBody({ ...base, date: "2026-12-16", time: "" }, stamp).occurred_at).toBe("2026-12-16T09:05:00");
});
