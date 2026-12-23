/** Text fields of a submitted form; a missing field, a file or a body that is not a form gives an empty string. */
export async function readTextFields<Name extends string>(
  request: Request,
  names: readonly Name[],
): Promise<Record<Name, string>> {
  let form: FormData | null = null;
  try {
    form = await request.formData();
  } catch {
    // Not a form submission (e.g. a JSON body): the caller answers like for any other missing field.
  }
  const fields = names.map((name) => {
    const value = form?.get(name);
    return [name, typeof value === "string" ? value : ""] as const;
  });
  return Object.fromEntries(fields) as Record<Name, string>;
}
