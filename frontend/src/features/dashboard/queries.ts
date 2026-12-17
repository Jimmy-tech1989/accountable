import { useQuery } from "@tanstack/react-query";
import { api } from "../../api";
import type { Stage } from "../../lib/stages";
import type { Activity } from "../../types";

export type Month = { month: string; won_cents: number; won_count: number };

export type DashboardData = {
  today: string;
  headline: {
    open_value_cents: number;
    open_expected_cents: number;
    open_count: number;
    won_this_month_cents: number;
    won_this_month_count: number;
    overdue_count: number;
    won_12_months_cents: number;
  };
  months: Month[];
  pipeline: { stage: Stage; count: number; value_cents: number; expected_cents: number }[];
  funnel: { stage: Stage; count: number; value_cents: number }[];
  recent: Activity[];
  follow_ups: { overdue: Activity[]; upcoming: Activity[] };
};

/** R42: refetched each time the dashboard opens, so changes made elsewhere show. */
export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<DashboardData>("/dashboard"),
    refetchOnMount: "always",
  });
}
