import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "../../api";
import type { Activity } from "../../types";

export type ActivityBody = {
  type: "note" | "call" | "email";
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
};

/** An edit sends the version it replaces, so the backend can refuse an out-of-date one (R67). */
export function useSaveActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version, body }: { id?: number; version?: number; body: ActivityBody }) =>
      id ? api.put<Activity>(`/activities/${id}`, { ...body, version }) : api.post<Activity>("/activities", body),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

/** Tick or untick a follow-up. Every list showing it refreshes after. */
export function useSetDone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api.patch<Activity>(`/activities/${id}/done`, { done }),
    onSuccess: (activity) => {
      toast(activity.done ? "Follow-up done" : "Follow-up open again");
      return queryClient.invalidateQueries();
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Couldn't save that. Please try again."),
  });
}
