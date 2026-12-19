import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { withDateCheck } from "../../components/dateCheck";
import { DateField, SelectField, TextAreaField, TextField, type OptionGroup } from "../../components/fields";
import { FormDialog } from "../../components/FormDialog";
import { useRecordForm } from "../../components/SaveConflict";
import { localToUtc, utcToLocal } from "../../lib/format";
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
): ActivityValues {
  return {
    type: "call",
    contact_id: preset.contactId ? String(preset.contactId) : "",
    deal_id: preset.dealId ? String(preset.dealId) : "",
    description: "",
    ...localDateAndTime(now.toISOString()),
    follow_up_date: "",
    done: false,
  };
}

/** What the form shows for an activity already logged. */
export function activityValues(activity: Activity): ActivityValues {
  return {
    type: activity.type === "stage_change" ? "note" : activity.type,
    contact_id: activity.contact_id ? String(activity.contact_id) : "",
    deal_id: activity.deal_id ? String(activity.deal_id) : "",
    description: activity.description,
    ...localDateAndTime(activity.occurred_at),
    follow_up_date: activity.follow_up_date ?? "",
    done: activity.done,
  };
}

/** The date and time fields, on the user's own clock (R65). */
function localDateAndTime(utc: string) {
  const [date, time] = utcToLocal(utc).split("T");
  return { date, time: time.slice(0, 5) };
}

/**
 * `startedAt` is the UTC time the form started with: the activity's own, or now. The form shows
 * minutes, so while the date and time are untouched it's sent as it was. Its seconds keep an activity
 * logged just after a stage change above it. A cleared time means the one in `startedAt` (concern 4).
 */
export function toActivityBody(values: ActivityValues, startedAt: string): ActivityBody {
  const v = activitySchema.parse(values);
  const shown = localDateAndTime(startedAt);
  const time = v.time || shown.time;
  const untouched = v.date === shown.date && time === shown.time;
  return {
    type: v.type,
    contact_id: v.contact_id ? Number(v.contact_id) : null,
    deal_id: v.deal_id ? Number(v.deal_id) : null,
    description: v.description,
    occurred_at: untouched ? startedAt : localToUtc(`${v.date}T${time}`),
    follow_up_date: v.follow_up_date || null,
    done: v.follow_up_date ? v.done : false,
  };
}

/** Now, in whole seconds like every time the backend stores. */
const nowInUtc = (now: Date) => `${now.toISOString().slice(0, 19)}Z`;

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
  const form = useForm<ActivityValues>({
    resolver: withDateCheck(zodResolver(activitySchema)),
    defaultValues: activity ? activityValues(activity) : activityDefaults({ contactId, dealId }, openedAt),
  });
  const { register, control, setFocus, formState } = form;
  const { onSubmit, formError, conflict } = useRecordForm({
    form,
    noun: "activity",
    record: activity,
    toValues: activityValues,
    save: (values, opened, version) =>
      save.mutateAsync({
        id: opened?.id,
        version,
        body: toActivityBody(values, opened?.occurred_at ?? nowInUtc(openedAt)),
      }),
    onSaved: () => {
      toast(activity ? "Activity saved" : "Activity logged");
      onOpenChange(false);
    },
    renamedFields: { occurred_at: "date" },
  });
  const errors = formState.errors;
  const [pickedContact, pickedDeal, followUpDate] = useWatch({
    control,
    name: ["contact_id", "deal_id", "follow_up_date"],
  });

  const { contactGroups, dealGroups } = useMemo(
    () => pickerGroups(contacts.data ?? [], deals.data ?? [], { contactId, dealId }),
    [contacts.data, deals.data, contactId, dealId],
  );

  return (
    <FormDialog
      onOpenChange={onOpenChange}
      title={activity ? "Edit activity" : "Log activity"}
      focusFirstField={() => setFocus("description")}
      onSubmit={onSubmit}
      submitting={save.isPending}
      formError={formError}
      conflict={conflict}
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
