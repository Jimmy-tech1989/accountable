import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import type { Organization, OrganizationDetail } from "../../types";

export type OrganizationBody = { name: string; website: string | null; industry: string | null; notes: string | null };

export function useOrganizations() {
  return useQuery({ queryKey: ["organizations"], queryFn: () => api.get<Organization[]>("/organizations") });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: ["organizations", id],
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  });
}

export function useSaveOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: OrganizationBody }) =>
      id ? api.put<Organization>(`/organizations/${id}`, body) : api.post<Organization>("/organizations", body),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
