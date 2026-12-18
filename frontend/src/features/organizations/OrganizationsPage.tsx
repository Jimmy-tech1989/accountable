import { useState } from "react";
import { useNavigate } from "react-router";
import { DataTable, type Columns } from "../../components/DataTable";
import { DeleteDialog } from "../../components/DeleteDialog";
import { PageHeader } from "../../components/Layout";
import { money } from "../../lib/format";
import type { Organization } from "../../types";
import { OrganizationForm } from "./OrganizationForm";
import { useOrganizations } from "./queries";

const columns: Columns<Organization> = [
  { accessorKey: "name", header: "Name" },
  { id: "industry", accessorFn: (o) => o.industry ?? "", header: "Industry" },
  {
    id: "website",
    accessorFn: (o) => o.website ?? "",
    header: "Website",
    cell: ({ row }) => <span className="muted">{row.original.website}</span>,
  },
  {
    accessorKey: "contact_count",
    header: "Contacts",
    enableGlobalFilter: false,
    meta: { align: "right" },
    cell: ({ row }) => <span className="num">{row.original.contact_count}</span>,
  },
  {
    accessorKey: "open_deal_count",
    header: "Open deals",
    enableGlobalFilter: false,
    meta: { align: "right" },
    cell: ({ row }) => <span className="num">{row.original.open_deal_count}</span>,
  },
  {
    accessorKey: "open_value_cents",
    header: "Open value (USD)",
    enableGlobalFilter: false,
    meta: { align: "right" },
    cell: ({ row }) => <span className="num">{money(row.original.open_value_cents)}</span>,
  },
];

export function OrganizationsPage() {
  const navigate = useNavigate();
  const organizations = useOrganizations();
  const [editing, setEditing] = useState<Organization | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Organization | null>(null);
  const count = organizations.data?.length ?? 0;

  return (
    <>
      <PageHeader
        title="Organizations"
        sub={organizations.data ? `${count} ${count === 1 ? "organization" : "organizations"}` : " "}
      />
      <DataTable
        data={organizations.data ?? NONE}
        columns={columns}
        noun="organizations"
        emptyText="No organizations yet. Add the first one."
        addLabel="Add organization"
        loading={organizations.isPending}
        failed={organizations.isError && !organizations.data}
        onAdd={() => setAdding(true)}
        onOpen={(o) => navigate(`/organizations/${o.id}`)}
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      <OrganizationForm
        open={adding || editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAdding(false);
            setEditing(null);
          }
        }}
        organization={editing}
      />
      {deleting && (
        <DeleteDialog
          kind="organization"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(o) => !o && setDeleting(null)}
        />
      )}
    </>
  );
}

const NONE: Organization[] = [];
