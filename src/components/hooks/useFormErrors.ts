import { useState, type SubmitEvent } from "react";
import { flushSync } from "react-dom";

type Errors<Field extends string> = Partial<Record<Field, string>>;

/** Checks a form when it is submitted: errors stop it and move the focus to the first field that needs a correction. */
export function useFormErrors<Field extends string>(
  fields: readonly Field[],
  validate: (values: Record<Field, string>) => Errors<Field>,
) {
  const [errors, setErrors] = useState<Errors<Field>>({});

  function clearError(field: Field) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    const data = new FormData(e.currentTarget);
    const values = Object.fromEntries(
      fields.map((field) => {
        const value = data.get(field);
        return [field, typeof value === "string" ? value : ""];
      }),
    ) as Record<Field, string>;

    const next = validate(values);
    const firstInvalid = fields.find((field) => next[field]);
    // Rendered at once, so that a screen reader finds the error next to the field it is moved to.
    flushSync(() => {
      setErrors(next);
    });
    if (firstInvalid) {
      e.preventDefault();
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${firstInvalid}"]`)?.focus();
    }
  }

  return { errors, clearError, handleSubmit };
}
