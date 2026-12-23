import type { APIRoute } from "astro";
import { deleteWordSet } from "@/lib/services/word-sets";
import { createClient } from "@/lib/supabase";
import { isUuid } from "@/lib/utils";

// Reached only from the confirmation page (src/pages/sets/[id]/delete.astro). The request carries nothing but the
// id in the address, so there is no form to parse.
export const POST: APIRoute = async (context) => {
  // PROTECTED_ROUTES in the middleware covers pages only, so the endpoint checks the session itself.
  if (!context.locals.user) {
    return context.redirect("/auth/signin");
  }

  const listWithError = (message: string) => context.redirect(`/sets?error=${encodeURIComponent(message)}`);

  const { id } = context.params;
  if (!isUuid(id)) {
    return listWithError("Nie znaleziono zestawu.");
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return listWithError("Baza danych nie jest skonfigurowana.");
  }

  const { found, error } = await deleteWordSet(supabase, id);
  if (error) {
    return context.redirect(
      `/sets/${id}/delete?error=${encodeURIComponent("Nie udało się usunąć zestawu. Spróbuj ponownie.")}`,
    );
  }
  if (!found) {
    // The second click of a double click, or a set deleted in another tab: not an error for the learner. Someone
    // else's set looks the same.
    return context.redirect("/sets?deleted=gone");
  }

  return context.redirect("/sets?deleted=1");
};
