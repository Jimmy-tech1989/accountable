import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, stubApi } from "../test/app";
import { aSession } from "../test/session";

const CHANGE = "PUT /auth/v1/user";
const refused = (code: string, status = 400) => ({ status, body: { error_code: code, msg: "Refused" } });

async function openDialog(answer?: unknown) {
  const sent = stubApi({ "GET /contacts": [], [CHANGE]: answer });
  renderApp("/contacts");
  await userEvent.click(screen.getByRole("button", { name: "User menu" }));
  await userEvent.click(screen.getByRole("menuitem", { name: "Change password" }));
  await waitFor(() => expect(screen.getByLabelText("Current password")).toHaveFocus());
  return sent;
}

async function save(current: string, next: string, again = next) {
  await userEvent.type(screen.getByLabelText("Current password"), current);
  await userEvent.type(screen.getByLabelText("New password"), next);
  await userEvent.type(screen.getByLabelText("New password again"), again);
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
}

test("changes the password with Supabase, confirms it and stays signed in (R66)", async () => {
  const sent = await openDialog(aSession().user);
  await save("old-password", "new-password");
  expect(await screen.findByText("Password changed")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Contacts" })).toBeInTheDocument();
  expect(sent).toEqual([
    {
      method: "PUT",
      path: "/auth/v1/user",
      body: expect.objectContaining({ current_password: "old-password", password: "new-password" }),
    },
  ]);
});

test("a short password and two that don't match are pointed out, without asking Supabase", async () => {
  const sent = await openDialog();
  await save("old-password", "short", "other");
  expect(await screen.findByText("New password needs at least 8 characters")).toBeInTheDocument();
  expect(screen.getByLabelText("New password")).toBeInvalid();
  expect(screen.getByText("The new passwords don't match")).toBeInTheDocument();
  expect(screen.getByLabelText("New password again")).toBeInvalid();
  expect(sent).toEqual([]);
});

test.each([
  ["a wrong current password", refused("current_password_invalid"), "Current password", "Current password is wrong"],
  ["the same password", refused("same_password", 422), "New password", "Choose a password you aren't using now"],
])("%s is pointed out on its field", async (_, answer, label, message) => {
  await openDialog(answer);
  await save("old-password", "new-password");
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.getByLabelText(label)).toBeInvalid();
});

test("with Supabase out of reach, says so and keeps the dialog open", async () => {
  await openDialog();
  await save("old-password", "new-password");
  expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the sign-in service");
  expect(screen.getByLabelText("Current password")).toHaveValue("old-password");
});

test("Escape closes it, and the menu's button has the focus again", async () => {
  await openDialog();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("button", { name: "User menu" })).toHaveFocus());
});
