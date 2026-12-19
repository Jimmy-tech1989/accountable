import * as Checkbox from "@radix-ui/react-checkbox";
import { ArrowRightLeft, Check, Mail, Pencil, Phone, StickyNote, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { DeleteDialog } from "../../components/DeleteDialog";
import { OverdueTag } from "../../components/Tags";
import { dateTime, shortDate } from "../../lib/format";
import type { Activity, ActivityType } from "../../types";
import { ActivityForm } from "./ActivityForm";
import { useSetDone } from "./queries";
import styles from "./Timeline.module.css";

export const TYPE_NAMES: Record<ActivityType, string> = {
  call: "Call",
  email: "Email",
  note: "Note",
  stage_change: "Stage change",
};

const ICONS = { call: Phone, email: Mail, note: StickyNote, stage_change: ArrowRightLeft };

/** Dot and icon colors by type, as on the dashboard: call Marigold, email Cerulean, note Coral, stage change Sea Green. */
export const TYPE_COLORS: Record<ActivityType, string> = {
  call: "var(--marigold)",
  email: "var(--cerulean)",
  note: "var(--coral)",
  stage_change: "var(--sea-green)",
};

export function DoneBox({ activity, label }: { activity: Activity; label?: string }) {
  const setDone = useSetDone();
  return (
    <Checkbox.Root
      className={styles.box}
      checked={activity.done}
      disabled={setDone.isPending}
      onCheckedChange={(checked) => setDone.mutate({ id: activity.id, done: checked === true })}
      aria-label={label ?? `Done: ${activity.description}`}
    >
      <Checkbox.Indicator>
        <Check size={14} strokeWidth={3} />
      </Checkbox.Indicator>
    </Checkbox.Root>
  );
}

type Props = {
  entries: Activity[];
  /** The record the page is about, so its own link is left out (R28). */
  on: { contactId?: number; dealId?: number };
  empty: string;
};

/** R28: newest first, with links, follow-ups and Edit and Delete on notes, calls and emails. */
export function Timeline({ entries, on, empty }: Props) {
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);

  return (
    <>
      {entries.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <ol className={styles.list}>
          {entries.map((a) => {
            const Icon = ICONS[a.type];
            const showContact = a.contact_id && a.contact_id !== on.contactId;
            const showDeal = a.deal_id && a.deal_id !== on.dealId;
            return (
              <li key={a.id} className={styles.entry} data-testid="timeline-entry">
                <span className={styles.icon} style={{ background: TYPE_COLORS[a.type] }} aria-hidden>
                  <Icon size={15} strokeWidth={2} />
                </span>
                <div className={styles.body}>
                  <div className={styles.top}>
                    <p className={styles.text}>
                      <span className="visually-hidden">{TYPE_NAMES[a.type]}: </span>
                      {a.description}
                    </p>
                    {a.type !== "stage_change" && (
                      <div className={styles.tools}>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Edit ${a.description}`}
                          onClick={() => setEditing(a)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          aria-label={`Delete ${a.description}`}
                          onClick={() => setDeleting(a)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                  <p className={styles.meta}>
                    <span>{TYPE_NAMES[a.type]}</span>
                    <span className="num">{dateTime(a.occurred_at)}</span>
                    <span>by {a.created_by_name}</span>
                    {showContact && <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>}
                    {showDeal && <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>}
                  </p>
                  {a.follow_up_date && (
                    <div className={`${styles.followUp} ${a.done ? styles.isDone : ""}`}>
                      <DoneBox activity={a} />
                      <span>
                        Follow up <span className="num">{shortDate(a.follow_up_date)}</span>
                      </span>
                      {a.overdue && <OverdueTag />}
                      {a.done && <span className={styles.doneText}>Done</span>}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <ActivityForm open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} activity={editing} />
      {deleting && (
        <DeleteDialog
          kind="activity"
          id={deleting.id}
          name={deleting.description}
          open
          onOpenChange={(o) => !o && setDeleting(null)}
        />
      )}
    </>
  );
}
