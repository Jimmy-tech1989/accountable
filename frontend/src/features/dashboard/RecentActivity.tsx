import { Link } from "react-router";
import { dateTime } from "../../lib/format";
import type { Activity } from "../../types";
import { TYPE_COLORS, TYPE_NAMES } from "../activities/Timeline";
import styles from "./RecentActivity.module.css";

/** R40: the 10 latest activities of every type, each with who added it and linking to its contact or deal. */
export function RecentActivity({ entries }: { entries: Activity[] }) {
  if (entries.length === 0)
    return <p className={styles.empty}>Nothing logged yet. Log an activity from a contact or deal.</p>;
  return (
    <ol className={styles.list}>
      {entries.map((a) => (
        <li
          key={a.id}
          className={styles.entry}
          style={{ ["--dot" as string]: TYPE_COLORS[a.type] }}
          data-testid="recent-activity"
        >
          <div>
            <span className="visually-hidden">{TYPE_NAMES[a.type]}: </span>
            {a.description}
          </div>
          <div className={styles.meta}>
            {a.contact_id && <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>}
            {a.contact_id && a.deal_id && ", "}
            {a.deal_id && <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>}
            {", "}
            <span className="num">{dateTime(a.occurred_at)}</span>, by {a.created_by_name}
          </div>
        </li>
      ))}
    </ol>
  );
}
