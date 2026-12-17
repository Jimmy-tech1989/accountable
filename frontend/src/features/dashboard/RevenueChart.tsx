import { Area, AreaChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import { moneyShort, moneyUsd, monthLong, monthShort } from "../../lib/format";
import { TooltipBox } from "./ChartTooltip";
import type { Month } from "./queries";

const TICK = { fill: "var(--sea-mist-tick)", fontFamily: "var(--font-mono)", fontSize: 11 };

/** R37: revenue won per month, the last 12 months, on the Midnight hero. */
export function RevenueChart({ months }: { months: Month[] }) {
  const data = months.map((m, i) => ({
    ...m,
    label: monthShort(m.month),
    dollars: m.won_cents / 100,
    // Only the current month is labelled on the chart; the rest are in the tooltip.
    current: i === months.length - 1 ? `${monthShort(m.month)} ${moneyShort(m.won_cents)}` : undefined,
  }));
  return (
    <AreaChart
      responsive
      style={{ width: "100%", height: 250 }}
      data={data}
      margin={{ top: 28, right: 30, bottom: 0, left: 0 }}
      accessibilityLayer
      aria-label="Revenue won per month, last 12 months"
    >
      <CartesianGrid vertical={false} stroke="var(--sea-mist-grid)" />
      <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} interval={0} tickMargin={10} />
      <YAxis
        tick={TICK}
        tickLine={false}
        axisLine={false}
        width={48}
        tickFormatter={(v: number) => (v === 0 ? "0" : moneyShort(v * 100))}
      />
      <Tooltip
        cursor={{ stroke: "var(--sea-mist-cursor)" }}
        content={({ active, payload }) => {
          const m = payload?.[0]?.payload as (typeof data)[number] | undefined;
          if (!active || !m) return null;
          return (
            <TooltipBox title={`${monthLong(m.month)} ${m.month.slice(0, 4)}`}>
              <div>{moneyUsd(m.won_cents)} won</div>
              <div>
                {m.won_count} {m.won_count === 1 ? "deal" : "deals"}
              </div>
            </TooltipBox>
          );
        }}
      />
      <Area
        type="monotone"
        dataKey="dollars"
        stroke="var(--sea-green)"
        strokeWidth={2.5}
        fill="var(--sea-green)"
        fillOpacity={0.14}
        isAnimationActive={false}
        dot={false}
        activeDot={{ r: 6, fill: "var(--sea-green)", stroke: "var(--ink)", strokeWidth: 3 }}
      >
        <LabelList
          dataKey="current"
          position="top"
          offset={14}
          style={{ fill: "var(--white)", fontFamily: "var(--font-mono)", fontSize: 12 }}
        />
      </Area>
    </AreaChart>
  );
}
