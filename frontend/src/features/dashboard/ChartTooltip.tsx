import type { ReactNode } from "react";
import styles from "./ChartTooltip.module.css";

/** The box every chart's tooltip uses: a title and exact figures. */
export function TooltipBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.box}>
      <div className={styles.title}>{title}</div>
      {children}
    </div>
  );
}
