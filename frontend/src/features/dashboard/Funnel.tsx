import { Funnel as RechartsFunnel, FunnelChart, LabelList, Tooltip } from "recharts";
import { moneyShort, moneyUsd } from "../../lib/format";
import { STAGE_COLORS, STAGE_NAMES } from "../../lib/stages";
import { TooltipBox } from "./ChartTooltip";
import type { DashboardData } from "./queries";

type Row = { name: string; value: number; count: number; fill: string };

/** R39: value reaching each stage, New to Won (concern 3), as a funnel in the stage colors. */
export function Funnel({ stages }: { stages: DashboardData["funnel"] }) {
  const data: Row[] = stages.map((s) => ({
    name: STAGE_NAMES[s.stage],
    value: s.value_cents,
    count: s.count,
    fill: STAGE_COLORS[s.stage].solid,
  }));
  return (
    <FunnelChart
      responsive
      style={{ width: "100%", height: 220 }}
      margin={{ top: 4, right: 110, bottom: 4, left: 0 }}
      accessibilityLayer
      aria-label="Sales funnel: value reaching each stage"
    >
      <Tooltip
        content={({ active, payload }) => {
          const row = payload?.[0]?.payload as Row | undefined;
          if (!active || !row) return null;
          return (
            <TooltipBox title={`Reached ${row.name}`}>
              <div>{moneyUsd(row.value)}</div>
              <div>
                {row.count} {row.count === 1 ? "deal" : "deals"}
              </div>
            </TooltipBox>
          );
        }}
      />
      <RechartsFunnel
        dataKey="value"
        data={data}
        isAnimationActive={false}
        lastShapeType="rectangle"
        stroke="var(--panel)"
        strokeWidth={2}
      >
        <LabelList
          position="right"
          content={(props) => {
            const { x, y, width, height, index } = props as {
              x: number;
              y: number;
              width: number;
              height: number;
              index: number;
            };
            const row = data[index];
            if (!row) return null;
            const left = Number(x) + Number(width) + 12;
            const mid = Number(y) + Number(height) / 2;
            return (
              <g>
                <text
                  x={left}
                  y={mid - 3}
                  fill="var(--ink)"
                  fontSize={13}
                  fontWeight={600}
                  fontFamily="var(--font-sans)"
                >
                  {row.name}
                </text>
                <text x={left} y={mid + 12} fill="var(--ink-muted)" fontSize={11} fontFamily="var(--font-mono)">
                  {moneyShort(row.value)}
                </text>
              </g>
            );
          }}
        />
      </RechartsFunnel>
    </FunnelChart>
  );
}
