import type { APIRoute } from "astro";
import { authErrorMessage, emailError, passwordError } from "@/lib/auth-rules";
import { readTextFields } from "@/lib/form";
import { createClient } from "@/lib/supabase";

function backWithError(message: string) {
  return `/auth/signin?error=${encodeURIComponent(message)}`;
}

export const POST: APIRoute = async (context) => {
  const { email, password } = await readTextFields(context.request, ["email", "password"]);
  const invalid = emailError(email) ?? passwordError(password);
  if (invalid) {
    return context.redirect(backWithError(invalid));
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(backWithError("Baza danych nie jest skonfigurowana."));
  }

  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    const message = authErrorMessage(error.code);
    if (!message) {
      // Only the code and status: the log must not collect learners' addresses.
      // eslint-disable-next-line no-console
      console.error("sign-in failed", { code: error.code, status: error.status });
    }
    return context.redirect(backWithError(message ?? "Nie udało się zalogować. Spróbuj ponownie."));
  }

  return context.redirect("/sets");
};
