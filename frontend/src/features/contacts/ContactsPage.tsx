import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { DataTable, type Columns } from "../../components/DataTable";
import { DeleteDialog } from "../../components/DeleteDialog";
import { PageHeader } from "../../components/Layout";
import { StatusTag } from "../../components/Tags";
import { STATUS_NAMES, STATUSES, type Status } from "../../lib/stages";
import type { Contact } from "../../types";
import { ContactForm } from "./ContactForm";
import styles from "./ContactsPage.module.css";
import { useContacts } from "./queries";

const STATUS_ORDER: Record<Status, number> = { lead: 0, qualified: 1, customer: 2 };

const columns: Columns<Contact> = [
  { accessorKey: "name", header: "Name" },
  { id: "organization", accessorFn: (c) => c.organization_name ?? "", header: "Organization" },
  { id: "job_title", accessorFn: (c) => c.job_title ?? "", header: "Job title" },
  { id: "email", accessorFn: (c) => c.email ?? "", header: "Email" },
  {
    id: "phone",
    accessorFn: (c) => c.phone ?? "",
    header: "Phone",
    cell: ({ row }) => <span className="num">{row.original.phone}</span>,
  },
  {
    id: "status",
    accessorFn: (c) => STATUS_NAMES[c.status],
    header: "Status",
    sortFn: (a, b) => STATUS_ORDER[a.original.status] - STATUS_ORDER[b.original.status],
    cell: ({ row }) => <StatusTag status={row.original.status} />,
  },
];

type Filter = "all" | Status;

export function ContactsPage() {
  const navigate = useNavigate();
  const contacts = useContacts();
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const all = contacts.data ?? NONE;
  const counts = useMemo(() => {
    const result: Record<Filter, number> = { all: all.length, lead: 0, qualified: 0, customer: 0 };
    for (const c of all) result[c.status] += 1;
    return result;
  }, [all]);
  const shown = useMemo(() => (filter === "all" ? all : all.filter((c) => c.status === filter)), [all, filter]);

  // R23: All, Lead, Qualified, Customer, each with its count.
  const filters = (
    <div className={styles.filters} role="group" aria-label="Filter by status">
      {(["all", ...STATUSES] as Filter[]).map((f) => (
        <button
          key={f}
          type="button"
          className={f === filter ? `${styles.filter} ${styles.on}` : styles.filter}
          aria-pressed={f === filter}
          onClick={() => setFilter(f)}
        >
          {f === "all" ? "All" : STATUS_NAMES[f]} <span className="num">{counts[f]}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader title="Contacts" sub={contacts.data ? "Leads, qualified contacts and customers" : " "} />
      <DataTable
        data={shown}
        columns={columns}
        noun="contacts"
        emptyText={
          filter === "all"
            ? "No contacts yet. Add the first one."
            : `No ${STATUS_NAMES[filter].toLowerCase()} contacts yet.`
        }
        addLabel="Add contact"
        loading={contacts.isPending}
        failed={contacts.isError && !contacts.data}
        toolbar={filters}
        onAdd={() => setAdding(true)}
        onOpen={(c) => navigate(`/contacts/${c.id}`)}
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      <ContactForm
        open={adding || editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAdding(false);
            setEditing(null);
          }
        }}
        contact={editing}
      />
      {deleting && (
        <DeleteDialog
          kind="contact"
          id={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(o) => !o && setDeleting(null)}
        />
      )}
    </>
  );
}

const NONE: Contact[] = [];
