import type { FieldErrors, FieldValues, Resolver } from "react-hook-form";

/** What's wrong with a date or time input's content, or null when it's whole or empty. */
function problem(input: HTMLInputElement): string | null {
  if (input.validity.badInput) return `Enter the whole ${input.type}, or clear it`;
  if (input.type === "date" && input.value && !/^[1-9]\d{3}-/.test(input.value)) {
    return "Enter the year with four digits, such as 2027";
  }
  return null;
}

/**
 * R16: the browser gives a half-typed date or time the same empty value as a cleared one, so a schema
 * can't tell them apart. This asks the inputs themselves, and adds their errors to the schema's.
 */
export function withDateCheck<V extends FieldValues, C, O>(resolver: Resolver<V, C, O>): Resolver<V, C, O> {
  return async (values, context, options) => {
    const result = await resolver(values, context, options);
    const found: Record<string, { type: string; message: string }> = {};
    for (const [name, field] of Object.entries(options.fields)) {
      const input = field.ref;
      if (!(input instanceof HTMLInputElement) || !["date", "time"].includes(input.type)) continue;
      const message = problem(input);
      if (message) found[name] = { type: "date", message };
    }
    if (Object.keys(found).length === 0) return result;
    return { values: {}, errors: { ...result.errors, ...found } as FieldErrors<V> };
  };
}
