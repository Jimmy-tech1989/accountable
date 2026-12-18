import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Link } from "react-router";
import { LateTag } from "../../components/Tags";
import { money, percent, shortDate } from "../../lib/format";
import type { Deal } from "../../types";
import styles from "./Card.module.css";

/** R30: name, organization, value, probability, close date, and Late when late. */
export function CardBody({ deal, lifted, onOpen }: { deal: Deal; lifted?: boolean; onOpen?: (id: number) => void }) {
  return (
    <div className={lifted ? `${styles.card} ${styles.lifted}` : styles.card} data-testid={lifted ? "dragged-card" : "deal-card"} data-deal={deal.name}>
      <Link to={`/deals/${deal.id}`} className={styles.name} tabIndex={-1} onClick={(e) => {
          // The card opens the deal on any click that reaches it, so this one stops here.
          e.stopPropagation();
          // The browser opens a new tab or window for these.
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          // Plain clicks go through the board, which ignores the click that ends a drag.
          e.preventDefault();
          onOpen?.(deal.id);
        }}
        draggable={false}
      >
        {deal.name}
      </Link>
      {deal.organization_name && <div className={styles.org}>{deal.organization_name}</div>}
      <div className={styles.row}>
        <span className={`num ${styles.value}`}>{money(deal.value_cents)}</span>
        {deal.late && <LateTag />}
      </div>
      <div className={`${styles.row} ${styles.meta}`}>
        <span className="num">{percent(deal.probability)}</span>
        <span className="num">{shortDate(deal.close_date)}</span>
      </div>
    </div>
  );
}

export function Card({ deal, onOpen }: { deal: Deal; onOpen: (id: number) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: deal.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? styles.placeholder : styles.slot}
      onClick={() => onOpen(deal.id)}
      {...attributes}
      {...listeners}
      aria-label={`${deal.name}, ${money(deal.value_cents)} USD`}
    >
      <CardBody deal={deal} onOpen={onOpen} />
    </div>
  );
}
