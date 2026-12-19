import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import type { Stage } from "../../lib/stages";
import type { Deal, DealDetail } from "../../types";

export type DealBody = {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value_cents: number;
  probability: number | null;
  close_date: string | null;
};

export const DEALS_KEY = ["deals"] as const;

export function useDeals() {
  return useQuery({ queryKey: DEALS_KEY, queryFn: () => api.get<Deal[]>("/deals") });
}

export function useDeal(id: number) {
  return useQuery({ queryKey: ["deals", id], queryFn: () => api.get<DealDetail>(`/deals/${id}`) });
}

/** An edit sends the version it replaces, so the backend can refuse an out-of-date one (R67). */
export function useSaveDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version, body }: { id?: number; version?: number; body: DealBody }) =>
      id ? api.put<Deal>(`/deals/${id}`, { ...body, version }) : api.post<Deal>("/deals", body),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
