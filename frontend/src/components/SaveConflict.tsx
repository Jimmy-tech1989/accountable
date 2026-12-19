// R67: saving a form never silently overwrites someone else's change. The four record forms share this.
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import { ApiError, conflictFrom } from "../api";
import { dateTime } from "../lib/format";
import type { Conflict, Tracked } from "../types";
import { applyServerErrors } from "./fields";
import styles from "./SaveConflict.module.css";

type SavedRecord = Tracked & { id: number };

export type ConflictChoice = {
  noun: string;
  conflict: Conflict;
  /** It changed once more while the person was choosing. */
  again: boolean;
  onLoadTheirs: () => void;
  onSaveMine: () => void;
};

type Props = ConflictChoice & { saving?: boolean };

/** Says who changed the record and when, and asks which version to keep. */
export function SaveConflict({ noun, conflict, again, onLoadTheirs, onSaveMine, saving }: Props) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  // The Save button that had the focus is gone, and the dialog may be scrolled away from this.
  useEffect(() => box.current?.focus(), [conflict]);

  return (
    <div
      ref={box}
      className={styles.conflict}
      role="group"
      tabIndex={-1}
      aria-labelledby={`${id}-who`}
      aria-describedby={`${id}-what`}
    >
      <p id={`${id}-who`} className={styles.who}>
        {again
          ? `This ${noun} was changed again, by ${conflict.changed_by}`
          : `${conflict.changed_by} changed this ${noun} after you opened it`}
      </p>
      <p id={`${id}-what`}>
        <span className="num">{dateTime(conflict.changed_at)}</span>. Your changes aren&apos;t saved yet. Loading their
        version replaces what you typed. Saving yours replaces theirs.
      </p>
      <div className={styles.choices}>
        <button type="button" className={`btn ${styles.choice}`} disabled={saving} onClick={onLoadTheirs}>
          Load their version
        </button>
        <button type="button" className={`btn ${styles.choice}`} disabled={saving} onClick={onSaveMine}>
          Save mine anyway
        </button>
      </div>
    </div>
  );
}

type Options<Row extends SavedRecord, Values extends FieldValues> = {
  form: UseFormReturn<Values>;
  /** What the messages call the record, such as "deal". */
  noun: string;
  /** The record to edit, or nothing when adding one. */
  record?: Row | null;
  toValues: (row: Row) => Values;
  /** `opened` is the record the form was filled from, and `version` the one this save replaces. */
  save: (values: Values, opened: Row | null, version?: number) => Promise<Row>;
  onSaved: (saved: Row) => void;
  onLoaded?: () => void;
  /** Backend field names that differ from the form's. */
  renamedFields?: Record<string, string>;
};

/** Saves a record form, and handles a save that's refused or fails. */
export function useRecordForm<Row extends SavedRecord, Values extends FieldValues>({
  form,
  noun,
  record,
  toValues,
  save,
  onSaved,
  onLoaded,
  renamedFields,
}: Options<Row, Values>) {
  const queryClient = useQueryClient();
  // Kept apart from `record`, which can refresh behind the form and would hide a teammate's change.
  const [opened, setOpened] = useState<Row | null>(record ?? null);
  const [refusal, setRefusal] = useState<{ conflict: Conflict<Row>; again: boolean } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  function showFailure(error: unknown, values: Values) {
    const conflict = conflictFrom<Row>(error);
    const deleted = opened !== null && error instanceof ApiError && error.status === 404;
    if (conflict) {
      setRefusal((before) => ({ conflict, again: before !== null }));
      setFormError(null);
    } else if (deleted) {
      setRefusal(null);
      setFormError(`This ${noun} has been deleted, so your changes can't be saved.`);
    } else {
      setFormError(applyServerErrors(error, form.setError, Object.keys(values), renamedFields) || null);
    }
    // What's loaded is out of date: the page behind, and the lists the form picks from.
    if (conflict || deleted) void queryClient.invalidateQueries();
  }

  const saveOver = (version?: number) =>
    form.handleSubmit(async (values) => {
      try {
        onSaved(await save(values, opened, version));
      } catch (error) {
        showFailure(error, values);
      }
    });

  function loadTheirs(current: Row) {
    form.reset(toValues(current));
    setOpened(current);
    setRefusal(null);
    setFormError(null);
    onLoaded?.();
  }

  const choice: ConflictChoice | null = refusal && {
    ...refusal,
    noun,
    onLoadTheirs: () => loadTheirs(refusal.conflict.current),
    onSaveMine: () => void saveOver(refusal.conflict.current.version)(),
  };
  return { opened, onSubmit: saveOver(opened?.version), formError, conflict: choice };
}
