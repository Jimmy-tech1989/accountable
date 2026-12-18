import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { DeleteDialog, deleteMessage } from "./DeleteDialog";

describe("deleteMessage (R17)", () => {
  test("organization keeps its contacts and deals", () => {
    expect(deleteMessage("organization", { name: "Northwind Ltd", contacts: 4, deals: 3 })).toBe(
      "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept, with no organization.",
    );
    expect(deleteMessage("organization", { name: "Solo", contacts: 1, deals: 0 })).toBe(
      "Delete Solo? Its 1 contact will be kept, with no organization.",
    );
    expect(deleteMessage("organization", { name: "Empty", contacts: 0, deals: 0 })).toBe(
      "Delete Empty? It has no contacts or deals.",
    );
  });
  test("contact deletes its activities and clears main contact", () => {
    expect(deleteMessage("contact", { name: "Ada Lane", activities: 5, deals: 2 })).toBe(
      "Delete Ada Lane? Their 5 activities will be deleted too, and 2 deals will be left with no main contact.",
    );
    expect(deleteMessage("contact", { name: "Bo", activities: 1, deals: 0 })).toBe(
      "Delete Bo? Their 1 activity will be deleted too.",
    );
  });
  test("deal deletes its activities", () => {
    expect(deleteMessage("deal", { name: "Big deal", activities: 6 })).toBe(
      "Delete Big deal? Its 6 activities, including stage changes, will be deleted too.",
    );
    expect(deleteMessage("deal", { name: "Small", activities: 0 })).toBe("Delete Small? It has no activities.");
  });
});

describe("DeleteDialog", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("loads the counts and shows the message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () => new Response(JSON.stringify({ name: "Northwind Ltd", contacts: 4, deals: 3 }), { status: 200 }),
      ),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DeleteDialog kind="organization" id={1} name="Northwind Ltd" open onOpenChange={() => {}} />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByText("Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept, with no organization."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled();
    expect(fetch).toHaveBeenCalledWith("/api/organizations/1/delete-impact", expect.anything());
  });
});
