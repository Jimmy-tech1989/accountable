import { Link } from "react-router";
import { parseDate } from "../../lib/format";
import type { Activity } from "../../types";
import { DoneBox } from "../activities/Timeline";
import styles from "./FollowUps.module.css";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** R41: overdue first (oldest first), then upcoming (soonest first). Ticking Done takes one off the list. */
export function FollowUps({ overdue, upcoming }: { overdue: Activity[]; upcoming: Activity[] }) {
  const all = [...overdue, ...upcoming];
  if (all.length === 0)
    return <p className={styles.empty}>No follow-ups. Add a follow-up date when you log an activity.</p>;
  return (
    <ul className={styles.list}>
      {all.map((a) => {
        const date = parseDate(a.follow_up_date!);
        return (
          <li key={a.id} className={styles.item} data-testid="follow-up">
            <div className={a.overdue ? `${styles.day} ${styles.over}` : styles.day}>
              <b className="num">{date.getDate()}</b>
              <span>{a.overdue ? "Overdue" : MONTHS[date.getMonth()]}</span>
            </div>
            <div className={styles.body}>
              <div className={styles.text}>{a.description}</div>
              <div className={styles.links}>
                {a.overdue && (
                  <span className="visually-hidden">
                    Overdue since {MONTHS[date.getMonth()]} {date.getDate()}.{" "}
                  </span>
                )}
                {a.contact_id && <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>}
                {a.contact_id && a.deal_id && ", "}
                {a.deal_id && <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>}, added by {a.created_by_name}
              </div>
            </div>
            <DoneBox activity={a} label={`Done: ${a.description}`} />
          </li>
        );
      })}
    </ul>
  );
}
