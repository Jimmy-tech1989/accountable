import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { FormEventHandler, ReactNode } from "react";
import styles from "./FormDialog.module.css";

type Props = {
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Puts the cursor in the field people fill in first. Otherwise it would start on the Close button. */
  focusFirstField: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  submitting?: boolean;
  formError?: string | null;
  saveLabel?: string;
  children: ReactNode;
};

/** An open dialog that holds one of the record forms, with Save and Cancel. */
export function FormDialog({
  onOpenChange,
  title,
  focusFirstField,
  onSubmit,
  submitting,
  formError,
  saveLabel = "Save",
  children,
}: Props) {
  return (
    <Dialog.Root open onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.content}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            focusFirstField();
          }}
        >
          <div className={styles.head}>
            <Dialog.Title className={styles.title}>{title}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Close">
              <X size={18} />
            </Dialog.Close>
          </div>
          <form onSubmit={onSubmit} noValidate>
            <div className={styles.body}>{children}</div>
            {formError && (
              <p className={styles.formError} role="alert">
                {formError}
              </p>
            )}
            <div className={styles.foot}>
              <Dialog.Close type="button" className="btn btn-quiet">
                Cancel
              </Dialog.Close>
              <button type="submit" className="btn" disabled={submitting}>
                {submitting ? "Saving" : saveLabel}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
