import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { moneyRounded, money } from "../../lib/format";
import { STAGE_COLORS, STAGE_NAMES, type Stage } from "../../lib/stages";
import type { Deal } from "../../types";
import type { Totals } from "./board";
import { Card } from "./Card";
import styles from "./Column.module.css";

type Props = {
  stage: Stage;
  deals: Deal[];
  totals: Totals;
  onAdd: (stage: Stage) => void;
  onOpen: (id: number) => void;
};

/** One stage, tinted in its color, with its count, value and expected revenue (R32). */
export function Column({ stage, deals, totals, onAdd, onOpen }: Props) {
  const { setNodeRef } = useDroppable({ id: stage });
  const name = STAGE_NAMES[stage];
  return (
    <section
      ref={setNodeRef}
      className={styles.column}
      style={{ background: STAGE_COLORS[stage].tint }}
      aria-label={`${name} column`}
      data-testid={`column-${stage}`}
    >
      <header className={styles.head}>
        <h2 className={styles.name}>
          {name}{" "}
          <span className="num" data-testid="column-count">
            {totals.count}
          </span>
        </h2>
        <div className={`num ${styles.value}`} data-testid="column-value">
          {money(totals.valueCents)}
        </div>
        <div className={styles.expected} data-testid="column-expected">
          expected <span className="num">{moneyRounded(totals.expectedCents)}</span>
        </div>
      </header>
      <SortableContext id={stage} items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div className={styles.cards}>
          {deals.map((deal) => (
            <Card key={deal.id} deal={deal} onOpen={onOpen} />
          ))}
          {deals.length === 0 && <p className={styles.empty}>No deals at this stage</p>}
        </div>
      </SortableContext>
      <button type="button" className={styles.add} onClick={() => onAdd(stage)} aria-label={`Add deal to ${name}`}>
        <Plus size={15} aria-hidden /> Add deal
      </button>
    </section>
  );
}
