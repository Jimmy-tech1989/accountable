import { organizationSchema, toOrganizationBody } from "./OrganizationForm";

const valid = { name: "Northwind Ltd", website: "", industry: "", notes: "" };

function errors(values: object) {
  const result = organizationSchema.safeParse({ ...valid, ...values });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
}

test("name is required (R16)", () => {
  expect(errors({ name: "" })).toEqual({ name: "Name is required" });
  expect(errors({ name: "   " })).toEqual({ name: "Name is required" });
  expect(errors({})).toEqual({});
});

test("website must be a web address if given", () => {
  for (const ok of ["", "example.com", "https://www.example.co.uk/about"]) expect(errors({ website: ok })).toEqual({});
  for (const bad of ["not a site", "localhost", "ftp://example.com", "http://"]) {
    expect(errors({ website: bad })).toEqual({ website: "Website must be a web address, such as example.com" });
  }
});

test("empty fields are sent as not given", () => {
  expect(toOrganizationBody({ ...valid, industry: " Retail " })).toEqual({
    name: "Northwind Ltd",
    website: null,
    industry: "Retail",
    notes: null,
  });
});
