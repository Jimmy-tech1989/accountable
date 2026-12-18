import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach } from "vitest";
import { ModeToggle } from "./ModeToggle";

const root = document.documentElement;

afterEach(() => {
  localStorage.clear();
  delete root.dataset.mode;
});

test("shows the mode it switches to, and switches on a click (R50)", async () => {
  render(<ModeToggle />);
  const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
  expect(toggle).toHaveTextContent("Dark");

  await userEvent.click(toggle);
  expect(root).toHaveAttribute("data-mode", "dark");
  expect(toggle).toHaveAccessibleName("Switch to light mode");
  expect(toggle).toHaveTextContent("Light");
});

test("opens showing Light when the page is already dark", () => {
  root.dataset.mode = "dark";
  render(<ModeToggle />);
  expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
});

test("works with the keyboard (R50)", async () => {
  render(<ModeToggle />);
  await userEvent.tab();
  expect(screen.getByRole("button")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(root).toHaveAttribute("data-mode", "dark");
  await userEvent.keyboard(" ");
  expect(root).toHaveAttribute("data-mode", "light");
});
