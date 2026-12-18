// Form inputs for React Hook Form, each with its label and error text.
import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import styles from "./fields.module.css";

type Common = { label: string; error?: string; hint?: ReactNode; className?: string };

function Wrap({ id, label, error, hint, className, children }: Common & { id: string; children: ReactNode }) {
  return (
    <div className={`${styles.field} ${className ?? ""}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        hint && <p className={styles.hint}>{hint}</p>
      )}
    </div>
  );
}

function aria(id: string, error?: string) {
  return { id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : undefined };
}

type InputProps = Common & Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & { ref?: Ref<HTMLInputElement> };

export function TextField({ label, error, hint, className, ...input }: InputProps) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className}>
      <input className={styles.input} {...aria(id, error)} {...input} />
    </Wrap>
  );
}

export function DateField(props: InputProps) {
  return <TextField type="date" {...props} />;
}

export function MoneyField({ label, error, hint, className, ...input }: InputProps) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className}>
      <div className={styles.affix}>
        <span aria-hidden>$</span>
        <input className={`${styles.input} num`} inputMode="decimal" {...aria(id, error)} {...input} />
        <span aria-hidden>USD</span>
      </div>
    </Wrap>
  );
}

type TextAreaProps = Common &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> & { ref?: Ref<HTMLTextAreaElement> };

export function TextAreaField({ label, error, hint, className, ...input }: TextAreaProps) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className}>
      <textarea className={styles.input} rows={3} {...aria(id, error)} {...input} />
    </Wrap>
  );
}

export type Option = { value: string; label: string };
export type OptionGroup = { label: string; options: Option[] };

type SelectProps = Common &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> & {
    ref?: Ref<HTMLSelectElement>;
    options?: Option[];
    groups?: OptionGroup[];
    emptyLabel?: string;
  };

/**
 * A select, also used as the record picker: groups put the most likely records first. A picker whose
 * options load late or change groups needs `value` as well as `register`, or the browser drops the
 * selection while the form still holds it.
 */
export function SelectField({ label, error, hint, className, options, groups, emptyLabel, ...select }: SelectProps) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className}>
      <select className={styles.input} {...aria(id, error)} {...select}>
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
        {options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {groups
          ?.filter((g) => g.options.length > 0)
          .map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          ))}
      </select>
    </Wrap>
  );
}

/** Put the backend's field errors (R16) on the form's fields; return a message for any that don't match a field. */
export function applyServerErrors<V extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<V>,
  fields: string[],
  rename: Record<string, string> = {},
): string {
  const e = error as { fields?: Record<string, string>; message?: string };
  let unmatched = "";
  for (const [field, message] of Object.entries(e.fields ?? {})) {
    const name = rename[field] ?? field;
    if (fields.includes(name)) setError(name as Path<V>, { type: "server", message });
    else unmatched = message;
  }
  if (!e.fields || Object.keys(e.fields).length === 0) return e.message ?? "Couldn't save. Please try again.";
  return unmatched;
}
