/** What a form action sends back to the screen. */
export type FormState = {
  ok?: boolean;
  /** Field name -> true when that field needs fixing. */
  fieldErrors?: Record<string, boolean>;
  /** A general error message key. */
  error?: "errorGeneric" | "required" | "needOneLine" | "estimateInvoiced";
  /** Values the person typed, so the form keeps them after an error. */
  values?: Record<string, string>;
};

export function formValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  formData.forEach((v, k) => {
    if (typeof v === "string" && !k.startsWith("$")) values[k] = v;
  });
  return values;
}
