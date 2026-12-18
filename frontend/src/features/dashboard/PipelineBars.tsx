import { money, moneyRounded } from "../../lib/format";
import { STAGE_COLORS, STAGE_NAMES } from "../../lib/stages";
import type { DashboardData } from "./queries";
import styles from "./PipelineBars.module.css";

/** R38: each open stage in one bar: the light part is its value, the solid part its expected revenue. */
export function PipelineBars({ stages }: { stages: DashboardData["pipeline"] }) {
  const max = Math.max(1, ...stages.map((s) => s.value_cents));
  return (
    <ul className={styles.list}>
      {stages.map((s) => {
        const color = STAGE_COLORS[s.stage].solid;
        const name = STAGE_NAMES[s.stage];
        return (
          <li key={s.stage} className={styles.stage} data-testid={`pipeline-${s.stage}`}>
            <div className={styles.name}>
              {name}
              <small>
                <span className="num">{s.count}</span> {s.count === 1 ? "deal" : "deals"}
              </small>
            </div>
            <div
              className={styles.track}
              title={`${name}: ${s.count} deals, ${money(s.value_cents)} USD, expected ${moneyRounded(s.expected_cents)} USD`}
            >
              <div className={styles.value} style={{ width: `${(s.value_cents / max) * 100}%`, background: color }} />
              <div
                className={styles.expected}
                style={{ width: `${(s.expected_cents / max) * 100}%`, background: color }}
              />
              <div className={`num ${styles.label}`}>{money(s.value_cents)}</div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
