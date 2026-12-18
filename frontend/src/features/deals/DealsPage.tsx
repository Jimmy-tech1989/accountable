import { useState } from "react";
import { useNavigate } from "react-router";
import { DataTable, type Columns } from "../../components/DataTable";
import { DeleteDialog } from "../../components/DeleteDialog";
import { PageHeader } from "../../components/Layout";
import { LateTag, StageBadge } from "../../components/Tags";
import { formatDate, money, percent } from "../../lib/format";
import { STAGE_NAMES, STAGES } from "../../lib/stages";
import type { Deal } from "../../types";
import { DealForm } from "./DealForm";
import styles from "./DealsPage.module.css";
import { useDeals } from "./queries";

const columns: Columns<Deal> = [
  { accessorKey: "name", header: "Name" },
  { id: "organization", accessorFn: (d) => d.organization_name ?? "", header: "Organization" },
  { id: "contact", accessorFn: (d) => d.contact_name ?? "", header: "Main contact" },
  {
    id: "stage",
    accessorFn: (d) => STAGE_NAMES[d.stage],
    header: "Stage",
    sortFn: (a, b) => STAGES.indexOf(a.original.stage) - STAGES.indexOf(b.original.stage),
    cell: ({ row }) => <StageBadge stage={row.original.stage} />,
  },
  {
    accessorKey: "value_cents",
    header: "Value (USD)",
    enableGlobalFilter: false,
    meta: { align: "right" },
    cell: ({ row }) => <span className="num">{money(row.original.value_cents)}</span>,
  },
  {
    accessorKey: "probability",
    header: "Probability",
    enableGlobalFilter: false,
    meta: { align: "right" },
    cell: ({ row }) => <span className="num">{percent(row.original.probability)}</span>,
  },
  {
    id: "close_date",
    accessorFn: (d) => d.close_date ?? undefined,
    header: "Close date",
    enableGlobalFilter: false,
    sortUndefined: "last",
    cell: ({ row }) => (
      <span className={styles.close}>
        <span className="num">{formatDate(row.original.close_date)}</span>
        {row.original.late && <LateTag />}
      </span>
    ),
  },
];

export function DealsPage() {
  const navigate = useNavigate();
  const deals = useDeals();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const all = deals.data ?? NONE;
  const late = all.filter((d) => d.late).length;

  return (
    <>
      <PageHeader title="Deals" sub={deals.data ? `${all.length} deals${late ? `, ${late} running late` : ""}` : " "} />
      <DataTable
        data={all}
        columns={columns}
        noun="deals"
        emptyText="No deals yet. Add one here or from the Pipeline."
        addLabel="Add deal"
        loading={deals.isPending}
        failed={deals.isError && !deals.data}
        onAdd={() => setAdding(true)}
        onOpen={(d) => navigate(`/deals/${d.id}`)}
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      <DealForm
        open={adding || editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAdding(false);
            setEditing(null);
          }
        }}
        deal={editing}
      />
      {deleting && (
        <DeleteDialog
          kind="deal"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(o) => !o && setDeleting(null)}
        />
      )}
    </>
  );
}

const NONE: Deal[] = [];
