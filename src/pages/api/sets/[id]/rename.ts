import type { APIRoute } from "astro";
import { NAME_REQUIRED, renameWordSet, wordSetNameSchema } from "@/lib/services/word-sets";
import { createClient } from "@/lib/supabase";
import { isUuid } from "@/lib/utils";

export const POST: APIRoute = async (context) => {
  // PROTECTED_ROUTES in the middleware covers pages only, so the endpoint checks the session itself.
  if (!context.locals.user) {
    return context.redirect("/auth/signin");
  }

  const { id } = context.params;
  if (!isUuid(id)) {
    return context.redirect(`/sets?error=${encodeURIComponent("Nie znaleziono zestawu.")}`);
  }
  const backWithError = (message: string) => context.redirect(`/sets/${id}?error=${encodeURIComponent(message)}`);

  let form: FormData;
  try {
    form = await context.request.formData();
  } catch {
    // Not a form submission (e.g. a JSON body): answer like any other invalid input instead of a 500.
    return backWithError(NAME_REQUIRED);
  }
  const parsed = wordSetNameSchema.safeParse({ name: form.get("name") });
  if (!parsed.success) {
    return backWithError(parsed.error.issues[0]?.message ?? NAME_REQUIRED);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return backWithError("Baza danych nie jest skonfigurowana.");
  }

  const { found, error } = await renameWordSet(supabase, id, parsed.data.name);
  if (error) {
    return backWithError("Nie udało się zmienić nazwy. Spróbuj ponownie.");
  }

  // A missing or someone else's set: its page answers with the usual 404.
  return context.redirect(found ? `/sets/${id}?renamed=1` : `/sets/${id}`);
};
