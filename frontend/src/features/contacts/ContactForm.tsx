import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { SelectField, TextField } from "../../components/fields";
import { FormDialog } from "../../components/FormDialog";
import { useRecordForm } from "../../components/SaveConflict";
import { STATUS_NAMES, STATUSES } from "../../lib/stages";
import type { Contact } from "../../types";
import { useOrganizations } from "../organizations/queries";
import { useSaveContact, type ContactBody } from "./queries";

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || z.email().safeParse(v).success, "Email must be an address such as name@example.com"),
  phone: z.string().trim(),
  job_title: z.string().trim(),
  organization_id: z.string(),
  status: z.enum(STATUSES, { message: "Status must be lead, qualified or customer" }),
});

export type ContactValues = z.input<typeof contactSchema>;

export function toContactBody(values: ContactValues): ContactBody {
  const v = contactSchema.parse(values);
  return {
    name: v.name,
    email: v.email || null,
    phone: v.phone || null,
    job_title: v.job_title || null,
    organization_id: v.organization_id ? Number(v.organization_id) : null,
    status: v.status,
  };
}

function initial(contact?: Contact | null, organizationId?: number): ContactValues {
  return {
    name: contact?.name ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    job_title: contact?.job_title ?? "",
    organization_id: String(contact?.organization_id ?? organizationId ?? ""),
    status: contact?.status ?? "lead",
  };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact | null;
};

/** Mounted only while it's open, so it starts afresh each time. */
export function ContactForm({ open, ...props }: Props) {
  return open ? <ContactFormDialog {...props} /> : null;
}

function ContactFormDialog({ onOpenChange, contact }: Omit<Props, "open">) {
  const save = useSaveContact();
  const organizations = useOrganizations();
  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: initial(contact),
  });
  const { register, control, setFocus, formState } = form;
  const errors = formState.errors;
  const organizationId = useWatch({ control, name: "organization_id" });

  const { onSubmit, formError, conflict } = useRecordForm({
    form,
    noun: "contact",
    record: contact,
    toValues: (current: Contact) => initial(current),
    save: (values, opened, version) => save.mutateAsync({ id: opened?.id, version, body: toContactBody(values) }),
    onSaved: () => {
      toast("Contact saved");
      onOpenChange(false);
    },
  });

  return (
    <FormDialog
      onOpenChange={onOpenChange}
      title={contact ? "Edit contact" : "Add contact"}
      focusFirstField={() => setFocus("name")}
      onSubmit={onSubmit}
      submitting={save.isPending}
      formError={formError}
      conflict={conflict}
    >
      <TextField className="wide" label="Name" error={errors.name?.message} {...register("name")} />
      <TextField label="Email" type="email" error={errors.email?.message} {...register("email")} />
      <TextField label="Phone" type="tel" error={errors.phone?.message} {...register("phone")} />
      <TextField label="Job title" error={errors.job_title?.message} {...register("job_title")} />
      <SelectField
        label="Status"
        error={errors.status?.message}
        options={STATUSES.map((s) => ({ value: s, label: STATUS_NAMES[s] }))}
        {...register("status")}
      />
      <SelectField
        className="wide"
        label="Organization"
        emptyLabel="No organization"
        error={errors.organization_id?.message}
        options={(organizations.data ?? []).map((o) => ({ value: String(o.id), label: o.name }))}
        {...register("organization_id")}
        value={organizationId}
      />
    </FormDialog>
  );
}
