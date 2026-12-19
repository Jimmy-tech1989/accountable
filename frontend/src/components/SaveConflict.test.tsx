import { focusManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fails, renderApp, stubApi } from "../test/app";
import { aContact, aDeal, anActivity, anOrganization } from "../test/records";
import type { Tracked } from "../types";

const MAYA = { version: 2, updated_by_name: "Maya Chen", updated_at: "2026-06-12T14:05:00Z" };

/** The backend's answer to a save over an older version than `current`. */
const refused = (current: Tracked) =>
  fails(409, {
    message: "This record has changed",
    changed_by: current.updated_by_name,
    changed_at: current.updated_at,
    current,
  });

const lists = {
  "GET /organizations": [anOrganization()],
  "GET /contacts": [aContact()],
  "GET /deals": [aDeal()],
  "GET /deals/8": { ...aDeal(), timeline: [anActivity()] },
};

const button = (name: string) => screen.findByRole("button", { name });
const click = async (name: string) => userEvent.click(await button(name));
const formCloses = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

/** Opens a form, types in one field and saves, as someone whose record is out of date. */
async function editAndSave(page: string, edit: string, field: string, typed: string) {
  renderApp(page);
  await click(edit);
  const input = within(await screen.findByRole("dialog")).getByLabelText(field);
  await userEvent.clear(input);
  await userEvent.type(input, typed);
  await click("Save");
}

// All four kinds of form behave the same.
const kinds = [
  {
    noun: "organization",
    page: "/organizations",
    edit: "Edit Northwind Ltd",
    field: "Industry",
    key: "industry",
    put: "PUT /organizations/1",
    current: anOrganization({ ...MAYA, industry: "Theirs" }),
  },
  {
    noun: "contact",
    page: "/contacts",
    edit: "Edit Ada Lane",
    field: "Job title",
    key: "job_title",
    put: "PUT /contacts/3",
    current: aContact({ ...MAYA, job_title: "Theirs" }),
  },
  {
    noun: "deal",
    page: "/deals",
    edit: "Edit ERP integration",
    field: "Name",
    key: "name",
    put: "PUT /deals/8",
    current: aDeal({ ...MAYA, name: "Theirs" }),
  },
  {
    noun: "activity",
    page: "/deals/8",
    edit: "Edit Talked about pricing",
    field: "Description",
    key: "description",
    put: "PUT /activities/20",
    current: anActivity({ ...MAYA, description: "Theirs", occurred_at: "2026-06-10T11:00:20Z" }),
  },
];

describe.each(kinds)("a refused save of an $noun (R67)", ({ noun, page, edit, field, key, put, current }) => {
  test("keeps what was typed, says who and when, and can load their version", async () => {
    const routes: Record<string, unknown> = { ...lists, [put]: refused(current) };
    const sent = stubApi(routes);
    await editAndSave(page, edit, field, "Mine");

    const conflict = await screen.findByRole("group", { name: `Maya Chen changed this ${noun} after you opened it` });
    expect(conflict).toHaveTextContent(/12 Jun( \d{4})?, 10:05/);
    expect(conflict).toHaveFocus();
    expect(screen.getByLabelText(field)).toHaveValue("Mine");
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();

    await click("Load their version");
    expect(screen.getByLabelText(field)).toHaveValue("Theirs");
    expect(conflict).not.toBeInTheDocument();
    expect(sent).toHaveLength(1);

    routes[put] = current;
    await click("Save");
    await formCloses();
    expect(sent[1].body).toMatchObject({ [key]: "Theirs", version: 2 });
  });

  test("can save mine over theirs", async () => {
    const routes: Record<string, unknown> = { ...lists, [put]: refused(current) };
    const sent = stubApi(routes);
    await editAndSave(page, edit, field, "Mine");
    await button("Save mine anyway");
    routes[put] = current;
    await click("Save mine anyway");
    await formCloses();
    expect(sent[0].body).toMatchObject({ [key]: "Mine", version: 1 });
    expect(sent[1].body).toEqual({ ...(sent[0].body as object), version: 2 });
  });

  test("says so when the record has been deleted", async () => {
    stubApi({ ...lists, [put]: fails(404, "Not found") });
    await editAndSave(page, edit, field, "Mine");
    expect(await screen.findByRole("alert")).toHaveTextContent(`This ${noun} has been deleted`);
    expect(screen.getByLabelText(field)).toHaveValue("Mine");
  });
});

const ORGANIZATION = kinds[0];
const editOrganization = () => editAndSave(ORGANIZATION.page, ORGANIZATION.edit, "Industry", "Mine");

test("asks again when the record changes once more before Save mine anyway", async () => {
  const routes: Record<string, unknown> = { ...lists, [ORGANIZATION.put]: refused(ORGANIZATION.current) };
  const sent = stubApi(routes);
  await editOrganization();
  await button("Save mine anyway");
  const samsChange = { ...MAYA, version: 3, updated_by_name: "Sam Reed" };
  routes[ORGANIZATION.put] = refused(anOrganization(samsChange));
  await click("Save mine anyway");
  expect(
    await screen.findByRole("group", { name: "This organization was changed again, by Sam Reed" }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Industry")).toHaveValue("Mine");

  routes[ORGANIZATION.put] = anOrganization();
  await click("Save mine anyway");
  await formCloses();
  expect(sent.map((s) => (s.body as Tracked).version)).toEqual([1, 2, 3]);
});

test("still offers both choices when Save mine anyway fails", async () => {
  const routes: Record<string, unknown> = { ...lists, [ORGANIZATION.put]: refused(ORGANIZATION.current) };
  stubApi(routes);
  await editOrganization();
  await button("Save mine anyway");
  routes[ORGANIZATION.put] = fails(500);
  await click("Save mine anyway");
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
  await click("Load their version");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Industry")).toHaveValue("Theirs");
});

describe("a record that refreshes behind its open form", () => {
  const organization = { ...anOrganization(), contacts: [], deals: [], timeline: [] };

  /** Coming back to the window loads the page's record again. */
  function comeBack() {
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 60_000);
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
  }

  afterEach(() => {
    vi.restoreAllMocks();
    focusManager.setFocused(undefined);
  });

  test("is still saved with the version the form opened with", async () => {
    const routes: Record<string, unknown> = {
      "GET /organizations/1": organization,
      [ORGANIZATION.put]: refused(ORGANIZATION.current),
    };
    const sent = stubApi(routes);
    renderApp("/organizations/1");
    await click("Edit");
    await userEvent.type(await screen.findByLabelText("Industry"), " goods");
    routes["GET /organizations/1"] = { ...organization, ...MAYA };
    comeBack();
    await screen.findByText(/Last changed by Maya Chen/);

    await click("Save");
    await button("Load their version");
    expect(sent[0].body).toMatchObject({ industry: "Retail goods", version: 1 });
  });

  test("keeps the form open when the record was deleted, then says it's gone", async () => {
    const routes: Record<string, unknown> = {
      "GET /organizations/1": organization,
      [ORGANIZATION.put]: fails(404, "Not found"),
    };
    stubApi(routes);
    renderApp("/organizations/1");
    await click("Edit");
    routes["GET /organizations/1"] = fails(404, "Not found");
    await click("Save");
    expect(await screen.findByRole("alert")).toHaveTextContent("This organization has been deleted");
    await click("Cancel");
    expect(await screen.findByRole("heading", { name: "No such organization" })).toBeInTheDocument();
  });
});

test("loading their deal brings its own probability back with its stage", async () => {
  stubApi({ ...lists, "PUT /deals/8": refused(aDeal({ ...MAYA, stage: "negotiation", probability: 65 })) });
  await editAndSave("/deals", "Edit ERP integration", "Probability of close (%)", "35");
  await click("Load their version");
  const probability = screen.getByLabelText("Probability of close (%)");
  expect(probability).toHaveValue("65");
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "New");
  expect(probability).toHaveValue("10");
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "Negotiation");
  expect(probability).toHaveValue("65");
});
