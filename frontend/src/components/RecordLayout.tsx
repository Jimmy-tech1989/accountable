import { Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { formatDate } from "../lib/format";
import type { Tracked } from "../types";
import styles from "./RecordLayout.module.css";

type Props = {
  kind: string;
  name: string;
  record: Tracked;
  back: { to: string; label: string };
  facts: ReactNode;
  tags?: ReactNode;
  actions?: ReactNode;
  onEdit: () => void;
  onDelete: () => void;
  left: ReactNode;
  right: ReactNode;
};

/** The shape every record page shares (spec, Record pages): header panel, then details left and timeline right. */
export function RecordLayout({ kind, name, record, back, facts, tags, actions, onEdit, onDelete, left, right }: Props) {
  return (
    <>
      <Link to={back.to} className={styles.back}>
        {back.label}
      </Link>
      <section className={`panel ${styles.header}`}>
        <div>
          <p className={styles.kind}>{kind}</p>
          <h1 className={styles.name}>
            {name} {tags}
          </h1>
          <div className={styles.facts}>{facts}</div>
        </div>
        <div className={styles.actions}>
          {actions}
          <button type="button" className="btn btn-quiet" onClick={onEdit}>
            <Pencil size={16} aria-hidden /> Edit
          </button>
          <button type="button" className="btn btn-quiet" onClick={onDelete}>
            <Trash2 size={16} aria-hidden /> Delete
          </button>
        </div>
      </section>
      <div className={styles.columns}>
        <div className={styles.left}>
          {left}
          <History record={record} />
        </div>
        <div>{right}</div>
      </div>
    </>
  );
}

/** R57: who added the record, and who last changed it once it has been. */
function History({ record }: { record: Tracked }) {
  return (
    <div className={styles.history}>
      <p>
        Added by {record.created_by_name}, <span className="num">{formatDate(record.created_at)}</span>
      </p>
      {record.version > 1 && (
        <p>
          Last changed by {record.updated_by_name}, <span className="num">{formatDate(record.updated_at)}</span>
        </p>
      )}
    </div>
  );
}

/** A label and value in the header's row of key facts. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.fact}>
      <span className={styles.factLabel}>{label}</span>
      <span className={styles.factValue}>{children}</span>
    </div>
  );
}

/** A panel listing linked records, with its empty state. */
export function LinkedList({
  title,
  empty,
  children,
  count,
}: {
  title: string;
  empty: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <h2 className="panel-title">
        {title} <span className="num muted">{count}</span>
      </h2>
      {count === 0 ? <p className={styles.empty}>{empty}</p> : <ul className={styles.list}>{children}</ul>}
    </section>
  );
}

export function LinkedItem({ to, name, meta, end }: { to: string; name: string; meta?: ReactNode; end?: ReactNode }) {
  return (
    <li className={styles.item}>
      <div>
        <Link to={to} className={styles.itemName}>
          {name}
        </Link>
        {meta && <div className={styles.itemMeta}>{meta}</div>}
      </div>
      {end && <div className={styles.itemEnd}>{end}</div>}
    </li>
  );
}
