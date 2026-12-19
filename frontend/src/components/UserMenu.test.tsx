import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach } from "vitest";
import { chooseMode } from "../lib/mode";
import { fails, renderApp, stubApi } from "../test/app";

const menuButton = () => screen.getByRole("button", { name: "User menu" });

async function openMenu(routes: Record<string, unknown> = {}) {
  stubApi({ "GET /contacts": [], ...routes });
  renderApp("/contacts");
  await userEvent.click(menuButton());
}

afterEach(() => {
  chooseMode("light");
  localStorage.clear();
});

test("shows who is signed in (R59)", async () => {
  await openMenu();
  expect(await screen.findByText("Ed Donner")).toBeInTheDocument();
  expect(screen.getByText("ed.donner@example.com")).toBeInTheDocument();
  expect(menuButton()).toHaveTextContent("ED");
});

test("the theme is chosen here, with the current one marked (R50)", async () => {
  await openMenu();
  expect(screen.getByRole("menuitemradio", { name: "Light" })).toBeChecked();
  await userEvent.click(screen.getByRole("menuitemradio", { name: "Dark" }));
  expect(document.documentElement).toHaveAttribute("data-mode", "dark");

  await userEvent.click(menuButton());
  expect(screen.getByRole("menuitemradio", { name: "Dark" })).toBeChecked();
  expect(screen.getByRole("menuitemradio", { name: "System" })).not.toBeChecked();
});

test("works with the keyboard, and Escape closes it", async () => {
  stubApi({ "GET /contacts": [] });
  renderApp("/contacts");
  menuButton().focus();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}{Enter}");
  expect(document.documentElement).toHaveAttribute("data-mode", "dark");

  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("menu")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  await waitFor(() => expect(menuButton()).toHaveFocus());
});

test("a click elsewhere closes it", async () => {
  await openMenu();
  await userEvent.click(screen.getByRole("heading", { name: "Contacts" }));
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

test("Sign out shows the sign-in screen (R56)", async () => {
  await openMenu({ "POST /auth/v1/logout?scope=local": { status: 204 } });
  await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
});

test("signing out still works when the name can't be loaded", async () => {
  await openMenu({ "GET /me": fails(500), "POST /auth/v1/logout?scope=local": { status: 204 } });
  expect(await screen.findByText("Couldn't load your name")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
});
