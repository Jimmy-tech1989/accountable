import { screen } from "@testing-library/react";
import { api, ApiError, conflictFrom } from "./api";
import { fails, renderApp, stubApi } from "./test/app";
import { aDeal } from "./test/records";
import { aSession, setSession } from "./test/session";

async function errorFrom(request: Promise<unknown>): Promise<ApiError> {
  const error = await request.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

test("sends JSON and returns the answer", async () => {
  const sent = stubApi({ "POST /deals": { id: 1 }, "DELETE /deals/1": { status: 204 } });
  expect(await api.post("/deals", { name: "New" })).toEqual({ id: 1 });
  expect(await api.delete("/deals/1")).toBeUndefined();
  expect(sent[0]).toEqual({ method: "POST", path: "/deals", body: { name: "New" } });
});

test("a 422 gives the first message for each field (R16)", async () => {
  stubApi({
    "PUT /deals/1": fails(422, [
      { field: "name", msg: "Name is required" },
      { field: "name", msg: "A second complaint" },
      { field: "value_cents", msg: "Value is required" },
      { field: null, msg: "Not about a field" },
    ]),
  });
  const error = await errorFrom(api.put("/deals/1", {}));
  expect(error.fields).toEqual({ name: "Name is required", value_cents: "Value is required" });
  expect(error.message).toBe("Name is required");
});

test.each([
  [fails(422, []), 422, "Some fields need fixing"],
  [fails(404, "Deal not found"), 404, "Deal not found"],
  [fails(404), 404, "Not found"],
  [fails(409, "Stage changes can't be changed"), 409, "Stage changes can't be changed"],
  [fails(500), 500, "Something went wrong. Please try again."],
])("an error answer becomes a plain message: %j", async (answer, status, message) => {
  stubApi({ "GET /deals/1": answer });
  expect(await errorFrom(api.get("/deals/1"))).toMatchObject({ status, message });
});

test("a backend that can't be reached says so", async () => {
  stubApi({});
  expect(await errorFrom(api.get("/deals"))).toMatchObject({
    status: 0,
    message: "Can't reach Accountable. Check your connection and try again.",
  });
});

test("every request carries the token and the browser's time zone (R55, R65)", async () => {
  stubApi({ "GET /deals": [], "DELETE /deals/1": { status: 204 } });
  await api.get("/deals");
  await api.delete("/deals/1");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  for (const [, init] of vi.mocked(fetch).mock.calls) {
    expect(init?.headers).toMatchObject({
      Authorization: "Bearer token-for-ed.donner@example.com",
      "X-Time-Zone": zone,
    });
  }
});

test("a refused save gives who changed it, when, and the record as it is now (R67)", async () => {
  const conflict = {
    message: "Maya Chen changed this deal",
    changed_by: "Maya Chen",
    changed_at: "2026-06-10T09:30:00Z",
    current: aDeal({ version: 2 }),
  };
  stubApi({ "PUT /deals/8": fails(409, conflict), "PUT /activities/1": fails(409, "Stage changes can't be changed") });
  const error = await errorFrom(api.put("/deals/8", {}));
  expect(error.message).toBe("Maya Chen changed this deal");
  expect(conflictFrom(error)).toEqual(conflict);
  expect(conflictFrom(await errorFrom(api.put("/activities/1", {})))).toBeNull();
});

describe("when the session is in doubt (R56)", () => {
  const signInButton = () => screen.findByRole("button", { name: "Sign in" });

  test("a 401 shows the sign-in screen", async () => {
    stubApi({ "GET /deals": fails(401, "Sign in first") });
    renderApp("/deals");
    expect(await signInButton()).toBeInTheDocument();
  });

  test("a 401 for an old token leaves a newer session alone", async () => {
    stubApi({});
    vi.mocked(fetch).mockImplementationOnce(async () => {
      setSession(aSession("maya.chen@example.com"));
      return new Response("{}", { status: 401 });
    });
    expect(await errorFrom(api.get("/deals"))).toMatchObject({ status: 401 });
    expect(localStorage.getItem("accountable-session")).toContain("maya.chen");
  });

  test.each([
    ["no connection", undefined],
    ["a 503", fails(503, "Can't check sign-ins right now")],
  ])("%s signs nobody out", async (_, answer) => {
    stubApi({ "GET /deals": answer });
    renderApp("/deals");
    expect(await screen.findByText(/Couldn't load deals/)).toBeInTheDocument();
    expect(localStorage.getItem("accountable-session")).toContain("ed.donner");
  });
});
