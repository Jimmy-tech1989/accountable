import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { withDateCheck } from "../../components/dateCheck";
import {
  applyServerErrors,
  DateField,
  SelectField,
  TextAreaField,
  TextField,
  type OptionGroup,
} from "../../components/fields";
import { FormDialog } from "../../components/FormDialog";
import { isoDate } from "../../lib/format";
import type { Activity, Contact, Deal } from "../../types";
import { useContacts } from "../contacts/queries";
import { useDeals } from "../deals/queries";
import styles from "./ActivityForm.module.css";
import { useSaveActivity, type ActivityBody } from "./queries";

export const activitySchema = z
  .object({
    type: z.enum(["note", "call", "email"], { message: "Type is required" }),
    contact_id: z.string(),
    deal_id: z.string(),
    description: z.string().trim().min(1, "Description is required"),
    date: z.string().min(1, "Date is required"),
    time: z.string(),
    follow_up_date: z.string(),
    done: z.boolean(),
  })
  .refine((v) => v.contact_id !== "" || v.deal_id !== "", {
    message: "Choose a contact or a deal, or both",
    path: ["contact_id"],
  });

export type ActivityValues = z.input<typeof activitySchema>;

/** R29: logged from a contact or deal, the form starts with it filled in. */
export function activityDefaults(
  preset: { contactId?: number | null; dealId?: number | null },
  now: Date = new Date(),
  activity?: Activity | null,
): ActivityValues {
  if (activity) {
    const [date, time = ""] = activity.occurred_at.split("T");
    return {
      type: activity.type === "stage_change" ? "note" : activity.type,
      contact_id: activity.contact_id ? String(activity.contact_id) : "",
      deal_id: activity.deal_id ? String(activity.deal_id) : "",
      description: activity.description,
      date,
      time: time.slice(0, 5),
      follow_up_date: activity.follow_up_date ?? "",
      done: activity.done,
    };
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    type: "call",
    contact_id: preset.contactId ? String(preset.contactId) : "",
    deal_id: preset.dealId ? String(preset.dealId) : "",
    description: "",
    date: isoDate(now),
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    follow_up_date: "",
    done: false,
  };
}

/** The moment the form starts with, to the second: the activity's own, or now. */
function startStamp(now: Date, activity?: Activity | null): string {
  return activity?.occurred_at ?? `${isoDate(now)}T${now.toTimeString().slice(0, 8)}`;
}

/**
 * The form shows minutes. When the date and time are still the ones in `stamp`, its seconds are
 * kept, so an activity logged just after a stage change sorts after it. A cleared time means the
 * one in `stamp` (concern 4: the time is optional and defaults to now).
 */
export function toActivityBody(values: ActivityValues, stamp = ""): ActivityBody {
  const v = activitySchema.parse(values);
  const minute = `${v.date}T${v.time || stamp.slice(11, 16) || "00:00"}`;
  return {
    type: v.type,
    contact_id: v.contact_id ? Number(v.contact_id) : null,
    deal_id: v.deal_id ? Number(v.deal_id) : null,
    description: v.description,
    occurred_at: stamp.startsWith(minute) ? stamp : `${minute}:00`,
    follow_up_date: v.follow_up_date || null,
    done: v.follow_up_date ? v.done : false,
  };
}

const option = (r: { id: number; name: string }) => ({ value: String(r.id), label: r.name });

/** From a contact, its deals come first; from a deal, its organization's contacts come first. */
export function pickerGroups(
  contacts: Contact[],
  deals: Deal[],
  preset: { contactId?: number | null; dealId?: number | null },
) {
  const contact = contacts.find((c) => c.id === preset.contactId);
  const deal = deals.find((d) => d.id === preset.dealId);

  let dealGroups: OptionGroup[] = [{ label: "Deals", options: deals.map(option) }];
  if (contact) {
    const theirs = deals.filter((d) => d.contact_id === contact.id);
    dealGroups = [
      { label: `${contact.name}'s deals`, options: theirs.map(option) },
      { label: "Other deals", options: deals.filter((d) => d.contact_id !== contact.id).map(option) },
    ];
  }

  let contactGroups: OptionGroup[] = [{ label: "Contacts", options: contacts.map(option) }];
  if (deal?.organization_id) {
    const atOrg = contacts.filter((c) => c.organization_id === deal.organization_id);
    contactGroups = [
      { label: `At ${deal.organization_name}`, options: atOrg.map(option) },
      {
        label: "Other contacts",
        options: contacts.filter((c) => c.organization_id !== deal.organization_id).map(option),
      },
    ];
  }
  return { contactGroups, dealGroups };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preset?: { contactId?: number | null; dealId?: number | null };
  activity?: Activity | null;
};

/** Mounted only while it's open, so it starts afresh each time. */
export function ActivityForm({ open, ...props }: Props) {
  return open ? <ActivityFormDialog {...props} /> : null;
}

function ActivityFormDialog({ onOpenChange, preset: { contactId, dealId } = {}, activity }: Omit<Props, "open">) {
  const save = useSaveActivity();
  const contacts = useContacts();
  const deals = useDeals();
  const [openedAt] = useState(() => new Date());
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<ActivityValues>({
    resolver: withDateCheck(zodResolver(activitySchema)),
    defaultValues: activityDefaults({ contactId, dealId }, openedAt, activity),
  });
  const { register, control, handleSubmit, setError, setFocus, formState } = form;
  const errors = formState.errors;
  const [pickedContact, pickedDeal, followUpDate] = useWatch({
    control,
    name: ["contact_id", "deal_id", "follow_up_date"],
  });

  const { contactGroups, dealGroups } = useMemo(
    () => pickerGroups(contacts.data ?? [], deals.data ?? [], { contactId, dealId }),
    [contacts.data, deals.data, contactId, dealId],
  );

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: activity?.id, body: toActivityBody(values, startStamp(openedAt, activity)) });
      toast(activity ? "Activity saved" : "Activity logged");
      onOpenChange(false);
    } catch (e) {
      setFormError(applyServerErrors(e, setError, Object.keys(values), { occurred_at: "date" }) || null);
    }
  });

  return (
    <FormDialog
      onOpenChange={onOpenChange}
      title={activity ? "Edit activity" : "Log activity"}
      focusFirstField={() => setFocus("description")}
      onSubmit={onSubmit}
      submitting={save.isPending}
      formError={formError}
    >
      <SelectField
        label="Type"
        error={errors.type?.message}
        options={[
          { value: "call", label: "Call" },
          { value: "email", label: "Email" },
          { value: "note", label: "Note" },
        ]}
        {...register("type")}
      />
      <div className={styles.when}>
        <DateField label="Date" error={errors.date?.message} {...register("date")} />
        <TextField label="Time" type="time" error={errors.time?.message} {...register("time")} />
      </div>
      <SelectField
        label="Contact"
        emptyLabel="No contact"
        groups={contactGroups}
        error={errors.contact_id?.message}
        {...register("contact_id")}
        value={pickedContact}
      />
      <SelectField
        label="Deal"
        emptyLabel="No deal"
        groups={dealGroups}
        error={errors.deal_id?.message}
        {...register("deal_id")}
        value={pickedDeal}
      />
      <TextAreaField
        className="wide"
        label="Description"
        error={errors.description?.message}
        {...register("description")}
      />
      <DateField
        label="Follow-up date"
        hint="Shows on the dashboard until it's done"
        error={errors.follow_up_date?.message}
        {...register("follow_up_date")}
      />
      {activity && followUpDate !== "" && (
        <label className={styles.done}>
          <input type="checkbox" {...register("done")} /> Follow-up done
        </label>
      )}
    </FormDialog>
  );
}
