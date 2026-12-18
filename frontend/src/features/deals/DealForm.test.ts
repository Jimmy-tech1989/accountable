import type { Contact, Deal } from "../../types";
import { contactGroups, dealDefaults, dealSchema, probabilityForStage, toDealBody, type DealValues } from "./DealForm";

const valid: DealValues = { ...dealDefaults(null, "proposal"), name: "ERP integration", value: "96,000" };

function errors(values: Partial<DealValues> | Record<string, unknown>) {
  const result = dealSchema.safeParse({ ...valid, ...values });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
}

test("name, stage and value are required (R16)", () => {
  expect(errors({ name: "" })).toEqual({ name: "Name is required" });
  expect(errors({ value: "" })).toEqual({ value: "Value is required" });
  expect(errors({ stage: "" })).toEqual({ stage: "Stage is required" });
});

test("value is zero or more", () => {
  expect(errors({ value: "0" })).toEqual({});
  expect(errors({ value: "-5" })).toEqual({ value: "Value must be zero or more" });
  expect(errors({ value: "10,000,000,000" })).toEqual({});
  expect(errors({ value: "10,000,000,000.01" })).toEqual({ value: "Value must be $10 billion or less" });
  expect(errors({ value: "lots" })).toEqual({ value: "Value must be a number" });
});

test("probability is a whole number from 0 to 100, or empty", () => {
  for (const ok of ["", "0", "55", "100"]) expect(errors({ probability: ok })).toEqual({});
  for (const bad of ["101", "-1", "12.5", "high"]) {
    expect(errors({ probability: bad })).toEqual({ probability: "Probability must be a whole number from 0 to 100" });
  }
});

test("a new deal starts with its stage and the stage's usual probability", () => {
  expect(dealDefaults(null, "negotiation")).toMatchObject({ stage: "negotiation", probability: "70" });
});

test("the body sent to the backend", () => {
  expect(toDealBody({ ...valid, organization_id: "2", close_date: "2027-01-15" })).toEqual({
    name: "ERP integration",
    organization_id: 2,
    contact_id: null,
    stage: "proposal",
    value_cents: 9_600_000,
    probability: 40,
    close_date: "2027-01-15",
  });
  expect(toDealBody({ ...valid, probability: "" }).probability).toBeNull();
});

test("the organization's contacts come first", () => {
  const contacts = [
    { id: 1, name: "Elsewhere", organization_id: 9 },
    { id: 2, name: "Here", organization_id: 4 },
  ] as Contact[];
  const groups = contactGroups(contacts, "4", "Northwind");
  expect(groups[0]).toEqual({ label: "At Northwind", options: [{ value: "2", label: "Here" }] });
  expect(groups[1].options).toEqual([{ value: "1", label: "Elsewhere" }]);
});

test("a stage brings its usual probability, and the deal's own stage brings back the deal's", () => {
  const deal = { stage: "proposal", probability: 55 } as Deal;
  expect(probabilityForStage("won", deal)).toBe(100);
  expect(probabilityForStage("proposal", deal)).toBe(55);
  expect(probabilityForStage("proposal")).toBe(40);
});
