import type { Stage, Status } from "../lib/stages";
import { STAGE_COLORS, STAGE_NAMES, STATUS_COLORS, STATUS_NAMES } from "../lib/stages";
import styles from "./Tags.module.css";

export function StageBadge({ stage }: { stage: Stage }) {
  const color = STAGE_COLORS[stage];
  return (
    <span className={styles.tag} style={{ background: color.solid, color: color.onSolid }}>
      {STAGE_NAMES[stage]}
    </span>
  );
}

export function StatusTag({ status }: { status: Status }) {
  const color = STATUS_COLORS[status];
  return (
    <span className={styles.tag} style={{ background: color.solid, color: color.onSolid }}>
      {STATUS_NAMES[status]}
    </span>
  );
}

export function LateTag() {
  return <span className={`${styles.tag} ${styles.alert}`}>Late</span>;
}

export function OverdueTag() {
  return <span className={`${styles.tag} ${styles.alert}`}>Overdue</span>;
}
