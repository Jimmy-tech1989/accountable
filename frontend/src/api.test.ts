import { api, ApiError } from "./api";
import { fails, stubApi } from "./test/app";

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
    message: "Can't reach Accountable. Check that it's still running.",
  });
});
