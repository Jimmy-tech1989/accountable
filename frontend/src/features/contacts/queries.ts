import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api";
import type { Status } from "../../lib/stages";
import type { Contact, ContactDetail } from "../../types";

export type ContactBody = {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: Status;
};

/** Every contact. The status filter works on this list in the browser, so its counts are always right. */
export function useContacts() {
  return useQuery({ queryKey: ["contacts"], queryFn: () => api.get<Contact[]>("/contacts") });
}

export function useContact(id: number) {
  return useQuery({ queryKey: ["contacts", id], queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) });
}

export function useSaveContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: ContactBody }) =>
      id ? api.put<Contact>(`/contacts/${id}`, body) : api.post<Contact>("/contacts", body),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
