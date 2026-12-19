import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { withDateCheck } from "../../components/dateCheck";
import { DateField, MoneyField, SelectField, TextField, type OptionGroup } from "../../components/fields";
import { FormDialog } from "../../components/FormDialog";
import { useRecordForm } from "../../components/SaveConflict";
import { centsToDollarsText, dollarsToCents } from "../../lib/format";
import { STAGE_NAMES, STAGES, USUAL_PROBABILITY, type Stage } from "../../lib/stages";
import type { Contact, Deal } from "../../types";
import { useContacts } from "../contacts/queries";
import { useOrganizations } from "../organizations/queries";
import { useSaveDeal, type DealBody } from "./queries";

/** The backend's limit: $10 billion. */
const MAX_VALUE_CENTS = 1_000_000_000_000;

export const dealSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  organization_id: z.string(),
  contact_id: z.string(),
  stage: z.enum(STAGES, { message: "Stage is required" }),
  value: z.string().superRefine((v, ctx) => {
    if (v.trim() === "") return ctx.addIssue({ code: "custom", message: "Value is required" });
    const cents = dollarsToCents(v);
    if (cents === null) return ctx.addIssue({ code: "custom", message: "Value must be a number" });
    if (cents < 0) ctx.addIssue({ code: "custom", message: "Value must be zero or more" });
    if (cents > MAX_VALUE_CENTS) ctx.addIssue({ code: "custom", message: "Value must be $10 billion or less" });
  }),
  probability: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 0 && Number(v) <= 100),
      "Probability must be a whole number from 0 to 100",
    ),
  close_date: z.string(),
});

export type DealValues = z.input<typeof dealSchema>;

export function toDealBody(values: DealValues): DealBody {
  const v = dealSchema.parse(values);
  return {
    name: v.name,
    organization_id: v.organization_id ? Number(v.organization_id) : null,
    contact_id: v.contact_id ? Number(v.contact_id) : null,
    stage: v.stage,
    value_cents: dollarsToCents(v.value) ?? 0,
    probability: v.probability === "" ? null : Number(v.probability),
    close_date: v.close_date || null,
  };
}

export function dealDefaults(deal?: Deal | null, stage: Stage = "new"): DealValues {
  if (deal) {
    return {
      name: deal.name,
      organization_id: deal.organization_id ? String(deal.organization_id) : "",
      contact_id: deal.contact_id ? String(deal.contact_id) : "",
      stage: deal.stage,
      value: centsToDollarsText(deal.value_cents),
      probability: String(deal.probability),
      close_date: deal.close_date ?? "",
    };
  }
  return {
    name: "",
    organization_id: "",
    contact_id: "",
    stage,
    value: "",
    probability: String(USUAL_PROBABILITY[stage]),
    close_date: "",
  };
}

/** R11: a stage's usual probability, or the deal's own when the stage is the one it's already at. */
export function probabilityForStage(stage: Stage, deal?: Deal | null): number {
  return deal && stage === deal.stage ? deal.probability : USUAL_PROBABILITY[stage];
}

/** Concern 8: the deal's organization's contacts come first, but any contact is allowed. */
export function contactGroups(contacts: Contact[], organizationId: string, organizationName?: string): OptionGroup[] {
  const option = (c: Contact) => ({ value: String(c.id), label: c.name });
  if (!organizationId) return [{ label: "Contacts", options: contacts.map(option) }];
  const id = Number(organizationId);
  return [
    {
      label: `At ${organizationName ?? "this organization"}`,
      options: contacts.filter((c) => c.organization_id === id).map(option),
    },
    { label: "Other contacts", options: contacts.filter((c) => c.organization_id !== id).map(option) },
  ];
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal | null;
  /** For Add deal in a pipeline column (R33). */
  stage?: Stage;
};

/** Mounted only while it's open, so it starts afresh each time. */
export function DealForm({ open, ...props }: Props) {
  return open ? <DealFormDialog {...props} /> : null;
}

function DealFormDialog({ onOpenChange, deal, stage = "new" }: Omit<Props, "open">) {
  const save = useSaveDeal();
  const organizations = useOrganizations();
  const contacts = useContacts();
  const [probabilityTyped, setProbabilityTyped] = useState(false);
  const form = useForm<DealValues>({
    resolver: withDateCheck(zodResolver(dealSchema)),
    defaultValues: dealDefaults(deal, stage),
  });
  const { register, control, setFocus, setValue, formState } = form;
  const { opened, onSubmit, formError, conflict } = useRecordForm({
    form,
    noun: "deal",
    record: deal,
    toValues: (current: Deal) => dealDefaults(current),
    save: (values, opened, version) => save.mutateAsync({ id: opened?.id, version, body: toDealBody(values) }),
    onSaved: () => {
      toast("Deal saved");
      onOpenChange(false);
    },
    onLoaded: () => setProbabilityTyped(false),
    renamedFields: { value_cents: "value" },
  });
  const errors = formState.errors;

  const [organizationId, contactId] = useWatch({ control, name: ["organization_id", "contact_id"] });
  const organizationName = organizations.data?.find((o) => String(o.id) === organizationId)?.name;
  const groups = useMemo(
    () => contactGroups(contacts.data ?? [], organizationId, organizationName),
    [contacts.data, organizationId, organizationName],
  );

  const stageField = register("stage", {
    onChange: (e) => {
      // A deal takes its new stage's usual probability, unless one was typed in this form (concern 6).
      if (!probabilityTyped) setValue("probability", String(probabilityForStage(e.target.value as Stage, opened)));
    },
  });
  const probabilityField = register("probability", {
    onChange: () => setProbabilityTyped(true),
  });

  return (
    <FormDialog
      onOpenChange={onOpenChange}
      title={deal ? "Edit deal" : "Add deal"}
      focusFirstField={() => setFocus("name")}
      onSubmit={onSubmit}
      submitting={save.isPending}
      formError={formError}
      conflict={conflict}
    >
      <TextField className="wide" label="Name" error={errors.name?.message} {...register("name")} />
      <SelectField
        label="Stage"
        error={errors.stage?.message}
        options={STAGES.map((s) => ({ value: s, label: STAGE_NAMES[s] }))}
        {...stageField}
      />
      <MoneyField label="Value" placeholder="0" error={errors.value?.message} {...register("value")} />
      <TextField
        label="Probability of close (%)"
        inputMode="numeric"
        error={errors.probability?.message}
        hint="Set by the stage unless you change it"
        {...probabilityField}
      />
      <DateField label="Close date" error={errors.close_date?.message} {...register("close_date")} />
      <SelectField
        label="Organization"
        emptyLabel="No organization"
        error={errors.organization_id?.message}
        options={(organizations.data ?? []).map((o) => ({ value: String(o.id), label: o.name }))}
        {...register("organization_id")}
        value={organizationId}
      />
      <SelectField
        label="Main contact"
        emptyLabel="No main contact"
        groups={groups}
        error={errors.contact_id?.message}
        {...register("contact_id")}
        value={contactId}
      />
    </FormDialog>
  );
}
