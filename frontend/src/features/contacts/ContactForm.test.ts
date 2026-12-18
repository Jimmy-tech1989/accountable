import { contactSchema, toContactBody, type ContactValues } from "./ContactForm";

const valid: ContactValues = {
  name: "Ada Lane",
  email: "",
  phone: "",
  job_title: "",
  organization_id: "",
  status: "lead",
};

function errors(values: Partial<ContactValues> | Record<string, unknown>) {
  const result = contactSchema.safeParse({ ...valid, ...values });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
}

test("name is required (R16)", () => {
  expect(errors({ name: " " })).toEqual({ name: "Name is required" });
});

test("email must be valid if given", () => {
  expect(errors({ email: "" })).toEqual({});
  expect(errors({ email: "ada@example.com" })).toEqual({});
  expect(errors({ email: "ada@" })).toEqual({ email: "Email must be an address such as name@example.com" });
  expect(errors({ email: "not an email" })).toEqual({ email: "Email must be an address such as name@example.com" });
});

test("status must be one of the three", () => {
  expect(errors({ status: "friend" })).toEqual({ status: "Status must be lead, qualified or customer" });
});

test("the body sent to the backend", () => {
  expect(toContactBody({ ...valid, organization_id: "4", email: " ada@example.com " })).toEqual({
    name: "Ada Lane",
    email: "ada@example.com",
    phone: null,
    job_title: null,
    organization_id: 4,
    status: "lead",
  });
});
