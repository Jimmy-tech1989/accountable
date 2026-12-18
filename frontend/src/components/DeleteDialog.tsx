import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "../api";
import styles from "./FormDialog.module.css";

export type DeleteKind = "organization" | "contact" | "deal" | "activity";

export type Impact = { name: string; contacts?: number; deals?: number; activities?: number };

const PATHS: Record<DeleteKind, string> = {
  organization: "/organizations",
  contact: "/contacts",
  deal: "/deals",
  activity: "/activities",
};

const LABELS: Record<DeleteKind, string> = {
  organization: "Organization",
  contact: "Contact",
  deal: "Deal",
  activity: "Activity",
};

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function organizationMessage({ name, contacts = 0, deals = 0 }: Impact): string {
  if (contacts === 0 && deals === 0) return `Delete ${name}? It has no contacts or deals.`;
  const parts = [contacts && count(contacts, "contact", "contacts"), deals && count(deals, "deal", "deals")];
  return `Delete ${name}? Its ${parts.filter(Boolean).join(" and ")} will be kept, with no organization.`;
}

function contactMessage({ name, activities = 0, deals = 0 }: Impact): string {
  const first =
    activities === 0
      ? "They have no activities"
      : `Their ${count(activities, "activity", "activities")} will be deleted too`;
  const second = deals === 0 ? "" : `, and ${count(deals, "deal", "deals")} will be left with no main contact`;
  return `Delete ${name}? ${first}${second}.`;
}

function dealMessage({ name, activities = 0 }: Impact): string {
  if (activities === 0) return `Delete ${name}? It has no activities.`;
  return `Delete ${name}? Its ${count(activities, "activity", "activities")}, including stage changes, will be deleted too.`;
}

const MESSAGES: Record<DeleteKind, (impact: Impact) => string> = {
  organization: organizationMessage,
  contact: contactMessage,
  deal: dealMessage,
  activity: ({ name }) => `Delete "${name}"? This can't be undone.`,
};

/** R17: names the record and says what happens to linked records, with counts. */
export function deleteMessage(kind: DeleteKind, impact: Impact): string {
  return MESSAGES[kind](impact);
}

type Props = {
  kind: DeleteKind;
  id: number;
  /** Shown while the counts load, and used as is for activities, which have no linked records. */
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
};

export function DeleteDialog({ kind, id, name, open, onOpenChange, onDeleted }: Props) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const path = `${PATHS[kind]}/${id}`;
  const impact = useQuery({
    queryKey: ["delete-impact", kind, id],
    queryFn: () => api.get<Impact>(`${path}/delete-impact`),
    enabled: open && kind !== "activity",
    staleTime: 0,
    gcTime: 0,
  });
  const remove = useMutation({
    mutationFn: () => api.delete(path),
    onSuccess: async () => {
      onOpenChange(false);
      onDeleted?.();
      toast(`${LABELS[kind]} deleted`);
      // The record is gone: refresh everything except its own queries, which would only 404. Removing
      // them instead would make the page, still mounted while the navigation transition runs, fetch again.
      const isGone = (key: readonly unknown[]) =>
        (key[0] === PATHS[kind].slice(1) && key[1] === id) ||
        (key[0] === "delete-impact" && key[1] === kind && key[2] === id);
      await queryClient.invalidateQueries({ predicate: (q) => !isGone(q.queryKey) });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Couldn't delete it. Please try again."),
  });

  const ready = kind === "activity" || impact.isSuccess;
  const message =
    kind === "activity" ? deleteMessage(kind, { name }) : impact.data ? deleteMessage(kind, impact.data) : null;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setError(null);
        onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.content} role="alertdialog" aria-describedby={`delete-${kind}-${id}`}>
          <div className={styles.head}>
            <Dialog.Title className={styles.title}>Delete {kind}</Dialog.Title>
          </div>
          <Dialog.Description id={`delete-${kind}-${id}`} className={styles.message}>
            {message ??
              (impact.isError ? `Couldn't check what's linked to ${name}.` : `Checking what's linked to ${name}`)}
          </Dialog.Description>
          {error && (
            <p className={styles.formError} role="alert">
              {error}
            </p>
          )}
          <div className={styles.foot}>
            <Dialog.Close className="btn btn-quiet">Cancel</Dialog.Close>
            <button
              type="button"
              className="btn btn-danger"
              disabled={!ready || remove.isPending}
              onClick={() => remove.mutate()}
            >
              {remove.isPending ? "Deleting" : "Delete"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
