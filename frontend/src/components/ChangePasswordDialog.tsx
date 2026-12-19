import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { AuthProblem, changePassword } from "../auth";
import { TextField } from "./fields";
import { FormDialog } from "./FormDialog";

const passwordSchema = z
  .object({
    current: z.string().min(1, "Current password is required"),
    new: z.string().min(8, "New password needs at least 8 characters"),
    again: z.string(),
  })
  .refine((values) => values.new === values.again, {
    path: ["again"],
    message: "The new passwords don't match",
    // Otherwise this waits until every other field is right.
    when: () => true,
  });

type PasswordValues = z.input<typeof passwordSchema>;

type Props = { onClose: () => void; returnFocus: () => void };

/** R66: straight to Supabase, never through the backend. */
export function ChangePasswordDialog({ onClose, returnFocus }: Props) {
  const [problem, setProblem] = useState<string | null>(null);
  const { register, handleSubmit, setError, setFocus, formState } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current: "", new: "", again: "" },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      await changePassword(values.current, values.new);
    } catch (e) {
      if (e instanceof AuthProblem && e.field) setError(e.field, { message: e.message }, { shouldFocus: true });
      else setProblem(e instanceof AuthProblem ? e.message : "Couldn't change the password. Please try again.");
      return;
    }
    toast("Password changed");
    onClose();
  });

  return (
    <FormDialog
      onOpenChange={onClose}
      title="Change password"
      focusFirstField={() => setFocus("current")}
      onSubmit={onSubmit}
      submitting={isSubmitting}
      formError={problem}
      returnFocus={returnFocus}
    >
      <TextField
        className="wide"
        label="Current password"
        type="password"
        autoComplete="current-password"
        error={errors.current?.message}
        {...register("current")}
      />
      <TextField
        className="wide"
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters"
        error={errors.new?.message}
        {...register("new")}
      />
      <TextField
        className="wide"
        label="New password again"
        type="password"
        autoComplete="new-password"
        error={errors.again?.message}
        {...register("again")}
      />
    </FormDialog>
  );
}
