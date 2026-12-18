import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { money, moneyShort, moneyUsd, monthLong, monthShort } from "../../lib/format";
import { TooltipBox } from "./ChartTooltip";
import type { Month } from "./queries";

const HEIGHT = 250;
/** The month labels start below this. An amount under a dot lower than this would run into them. */
const LOWEST_DOT = HEIGHT - 60;

const TICK = { fill: "var(--sea-mist-tick)", fontFamily: "var(--font-mono)", fontSize: 11 };

/** R37: revenue won per month, the last 12 months, on the Midnight hero. */
export function RevenueChart({ months }: { months: Month[] }) {
  const data = months.map((m, i) => ({
    ...m,
    label: monthShort(m.month),
    dollars: m.won_cents / 100,
    // Only the current month is labelled on the chart; the rest are in the tooltip.
    current: i === months.length - 1 ? `${monthShort(m.month)} ${money(m.won_cents)}` : undefined,
  }));
  return (
    <AreaChart
      responsive
      style={{ width: "100%", height: HEIGHT }}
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
        // The mockup marks the current month with a dot, its amount below and to the left,
        // or above when the dot is near the axis. The outline keeps the line from crossing the amount.
        dot={(p: { cx?: number; cy?: number; index?: number }) =>
          p.index === data.length - 1 && p.cx != null && p.cy != null ? (
            <g key="current">
              <circle cx={p.cx} cy={p.cy} r={6} fill="var(--sea-green)" stroke="var(--midnight)" strokeWidth={3} />
              <text
                x={p.cx - 10}
                y={p.cy > LOWEST_DOT ? p.cy - 14 : p.cy + 26}
                textAnchor="end"
                stroke="var(--midnight)"
                strokeWidth={5}
                paintOrder="stroke"
                style={{ fill: "var(--white)", fontFamily: "var(--font-mono)", fontSize: 12 }}
              >
                {data[p.index].current}
              </text>
            </g>
          ) : (
            <g key={`d${p.index}`} />
          )
        }
        activeDot={{ r: 6, fill: "var(--sea-green)", stroke: "var(--midnight)", strokeWidth: 3 }}
      />
    </AreaChart>
  );
}
