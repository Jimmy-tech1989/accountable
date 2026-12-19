import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fails, renderApp, stubApi } from "../../test/app";
import { aSession, setSession } from "../../test/session";

const SIGN_IN = "POST /auth/v1/token?grant_type=password";
const wrongDetails = { status: 400, body: { error_code: "invalid_credentials", msg: "Invalid login credentials" } };

beforeEach(() => setSession(null));

async function signInAs(email: string, password: string) {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

test("signing in opens the page asked for (R54)", async () => {
  const sent = stubApi({ [SIGN_IN]: aSession(), "GET /contacts": [] });
  renderApp("/contacts");
  await waitFor(() => expect(screen.getByLabelText("Email")).toHaveFocus());
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

  await signInAs("ed.donner@example.com", "correct-password");
  expect(await screen.findByRole("heading", { name: "Contacts" })).toBeInTheDocument();
  expect(sent[0].body).toMatchObject({ email: "ed.donner@example.com", password: "correct-password" });
});

test.each([
  ["wrong details", wrongDetails, "Email or password is wrong"],
  ["Supabase out of reach", undefined, "Can't reach the sign-in service. Check your connection and try again."],
  ["Supabase failing", fails(500), "Can't reach the sign-in service. Check your connection and try again."],
])("%s: says so, keeps the email and can be tried again", async (_, answer, message) => {
  const routes: Record<string, unknown> = { [SIGN_IN]: answer, "GET /contacts": [] };
  stubApi(routes);
  renderApp("/contacts");
  await signInAs("ed.donner@example.com", "a-password");
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(screen.getByLabelText("Email")).toHaveValue("ed.donner@example.com");

  routes[SIGN_IN] = aSession();
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("heading", { name: "Contacts" })).toBeInTheDocument();
});

test("empty fields are pointed out without asking Supabase", async () => {
  const sent = stubApi({});
  renderApp("/");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Email is required")).toBeInTheDocument();
  expect(screen.getByText("Password is required")).toBeInTheDocument();
  expect(sent).toEqual([]);
});
