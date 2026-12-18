import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DataTable, type Columns } from "./DataTable";

type Row = { id: number; name: string; industry: string; value: number };

const rows: Row[] = [
  { id: 1, name: "Northwind", industry: "Retail", value: 300 },
  { id: 2, name: "Acme", industry: "Manufacturing", value: 100 },
  { id: 3, name: "Brightmill", industry: "Food", value: 200 },
];

const columns: Columns<Row> = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "industry", header: "Industry" },
  { accessorKey: "value", header: "Value", enableGlobalFilter: false },
];

function setup(data = rows) {
  const props = { onAdd: vi.fn(), onOpen: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  render(
    <DataTable
      data={data}
      columns={columns}
      noun="organizations"
      emptyText="No organizations yet. Add the first one."
      addLabel="Add"
      {...props}
    />,
  );
  return props;
}

function names() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].textContent);
}

test("search matches any shown text column as you type (R21)", async () => {
  setup();
  const search = screen.getByRole("searchbox", { name: "Search organizations" });
  await userEvent.type(search, "manu");
  expect(names()).toEqual(["Acme"]);
  await userEvent.clear(search);
  await userEvent.type(search, "BRIGHT");
  expect(names()).toEqual(["Brightmill"]);
  await userEvent.clear(search);
  await userEvent.type(search, "zzz");
  expect(screen.getByText('No organizations match "zzz".')).toBeInTheDocument();
});

test("clicking a heading sorts, and clicking again reverses", async () => {
  setup();
  expect(names()).toEqual(["Northwind", "Acme", "Brightmill"]);
  await userEvent.click(screen.getByRole("button", { name: "Name" }));
  expect(names()).toEqual(["Acme", "Brightmill", "Northwind"]);
  await userEvent.click(screen.getByRole("button", { name: "Name" }));
  expect(names()).toEqual(["Northwind", "Brightmill", "Acme"]);
  await userEvent.click(screen.getByRole("button", { name: "Value" }));
  const sorted = names();
  // Numbers sort by value whichever direction comes first.
  expect([
    ["Acme", "Brightmill", "Northwind"],
    ["Northwind", "Brightmill", "Acme"],
  ]).toContainEqual(sorted);
  expect(screen.getByRole("columnheader", { name: "Value" })).toHaveAttribute("aria-sort");
});

test("row actions", async () => {
  const props = setup();
  await userEvent.click(screen.getByRole("button", { name: "Edit Acme" }));
  expect(props.onEdit).toHaveBeenCalledWith(rows[1]);
  expect(props.onOpen).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Delete Acme" }));
  expect(props.onDelete).toHaveBeenCalledWith(rows[1]);
  await userEvent.click(screen.getByText("Northwind"));
  expect(props.onOpen).toHaveBeenCalledWith(rows[0]);
});

test("empty state says what's missing and how to add it (R47)", () => {
  setup([]);
  expect(screen.getByText("No organizations yet. Add the first one.")).toBeInTheDocument();
});

test("a failed load doesn't say there are no records", () => {
  const none = vi.fn();
  render(
    <DataTable
      data={[]}
      columns={columns}
      noun="organizations"
      emptyText="No organizations yet."
      addLabel="Add"
      failed
      onAdd={none}
      onOpen={none}
      onEdit={none}
      onDelete={none}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load organizations.");
  expect(screen.queryByText("No organizations yet.")).not.toBeInTheDocument();
});
