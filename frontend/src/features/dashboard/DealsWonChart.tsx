import { Bar, BarChart, Cell, LabelList, Tooltip, XAxis } from "recharts";
import { moneyUsd, monthLong, monthShort } from "../../lib/format";
import { TooltipBox } from "./ChartTooltip";
import type { Month } from "./queries";

const TICK = { fill: "var(--ink-muted)", fontFamily: "var(--font-mono)", fontSize: 11 };

/** R37: deals won per month. Cerulean bars, the current month in Sea Green, the count above each bar. */
export function DealsWonChart({ months }: { months: Month[] }) {
  const data = months.map((m) => ({ ...m, label: monthShort(m.month).slice(0, 1) }));
  return (
    <BarChart
      responsive
      style={{ width: "100%", height: 210 }}
      data={data}
      margin={{ top: 22, right: 4, bottom: 0, left: 4 }}
      barCategoryGap="22%"
      accessibilityLayer
      aria-label="Deals won per month, last 12 months"
    >
      <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} interval={0} />
      <Tooltip
        cursor={{ fill: "var(--ink-faint)" }}
        content={({ active, payload }) => {
          const m = payload?.[0]?.payload as (typeof data)[number] | undefined;
          if (!active || !m) return null;
          return (
            <TooltipBox title={`${monthLong(m.month)} ${m.month.slice(0, 4)}`}>
              <div>
                {m.won_count} {m.won_count === 1 ? "deal" : "deals"} won
              </div>
              <div>{moneyUsd(m.won_cents)}</div>
            </TooltipBox>
          );
        }}
      />
      <Bar dataKey="won_count" radius={[4, 4, 0, 0]} isAnimationActive={false} minPointSize={0}>
        {data.map((m, i) => (
          <Cell key={m.month} fill={i === data.length - 1 ? "var(--sea-green)" : "var(--cerulean)"} />
        ))}
        <LabelList
          dataKey="won_count"
          position="top"
          style={{ fill: "var(--ink-muted)", fontFamily: "var(--font-mono)", fontSize: 11 }}
        />
      </Bar>
    </BarChart>
  );
}
