import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { applyServerErrors, TextAreaField, TextField } from "../../components/fields";
import { FormDialog } from "../../components/FormDialog";
import type { Organization } from "../../types";
import { useSaveOrganization, type OrganizationBody } from "./queries";

/** The backend's website rule: a domain with a dot, with or without http(s)://, and an optional path. */
export const WEBSITE = /^(https?:\/\/)?([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i;

export const organizationSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  website: z
    .string()
    .trim()
    .refine((v) => v === "" || WEBSITE.test(v), "Website must be a web address, such as example.com"),
  industry: z.string().trim(),
  notes: z.string().trim(),
});

export type OrganizationValues = z.input<typeof organizationSchema>;

export function toOrganizationBody(values: OrganizationValues): OrganizationBody {
  const v = organizationSchema.parse(values);
  return { name: v.name, website: v.website || null, industry: v.industry || null, notes: v.notes || null };
}

function initial(org?: Organization | null): OrganizationValues {
  return { name: org?.name ?? "", website: org?.website ?? "", industry: org?.industry ?? "", notes: org?.notes ?? "" };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization | null;
  onSaved?: (org: Organization) => void;
};

/** Mounted only while it's open, so it starts afresh each time. */
export function OrganizationForm({ open, ...props }: Props) {
  return open ? <OrganizationFormDialog {...props} /> : null;
}

function OrganizationFormDialog({ onOpenChange, organization, onSaved }: Omit<Props, "open">) {
  const save = useSaveOrganization();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<OrganizationValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: initial(organization),
  });
  const { register, handleSubmit, setError, setFocus, formState } = form;

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync({ id: organization?.id, body: toOrganizationBody(values) });
      toast("Organization saved");
      onOpenChange(false);
      onSaved?.(saved);
    } catch (e) {
      setFormError(applyServerErrors(e, setError, Object.keys(values)) || null);
    }
  });

  return (
    <FormDialog
      onOpenChange={onOpenChange}
      title={organization ? "Edit organization" : "Add organization"}
      focusFirstField={() => setFocus("name")}
      onSubmit={onSubmit}
      submitting={save.isPending}
      formError={formError}
    >
      <TextField className="wide" label="Name" error={formState.errors.name?.message} {...register("name")} />
      <TextField label="Industry" error={formState.errors.industry?.message} {...register("industry")} />
      <TextField
        label="Website"
        placeholder="example.com"
        error={formState.errors.website?.message}
        {...register("website")}
      />
      <TextAreaField className="wide" label="Notes" error={formState.errors.notes?.message} {...register("notes")} />
    </FormDialog>
  );
}
