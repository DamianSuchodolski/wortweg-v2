import type { APIRoute } from "astro";
import { NAME_REQUIRED, createWordSet, wordSetNameSchema } from "@/lib/services/word-sets";
import { createClient } from "@/lib/supabase";

function backWithError(message: string) {
  return `/sets?error=${encodeURIComponent(message)}`;
}

export const POST: APIRoute = async (context) => {
  // PROTECTED_ROUTES in the middleware covers pages only, so the endpoint checks the session itself.
  if (!context.locals.user) {
    return context.redirect("/auth/signin");
  }

  let form: FormData;
  try {
    form = await context.request.formData();
  } catch {
    // Not a form submission (e.g. a JSON body): answer like any other invalid input instead of a 500.
    return context.redirect(backWithError(NAME_REQUIRED));
  }
  const parsed = wordSetNameSchema.safeParse({ name: form.get("name") });
  if (!parsed.success) {
    return context.redirect(backWithError(parsed.error.issues[0]?.message ?? NAME_REQUIRED));
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(backWithError("Baza danych nie jest skonfigurowana."));
  }

  const { error } = await createWordSet(supabase, parsed.data.name);
  if (error) {
    return context.redirect(backWithError("Nie udało się utworzyć zestawu. Spróbuj ponownie."));
  }

  return context.redirect("/sets");
};
