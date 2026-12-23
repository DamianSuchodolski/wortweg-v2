import type { APIRoute } from "astro";
import { authErrorMessage, confirmationError, emailError, newPasswordError } from "@/lib/auth-rules";
import { readTextFields } from "@/lib/form";
import { createClient } from "@/lib/supabase";

function backWithError(message: string) {
  return `/auth/signup?error=${encodeURIComponent(message)}`;
}

export const POST: APIRoute = async (context) => {
  const { email, password, confirmPassword } = await readTextFields(context.request, [
    "email",
    "password",
    "confirmPassword",
  ]);
  const invalid = emailError(email) ?? newPasswordError(password) ?? confirmationError(password, confirmPassword);
  if (invalid) {
    return context.redirect(backWithError(invalid));
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(backWithError("Baza danych nie jest skonfigurowana."));
  }

  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) {
    const message = authErrorMessage(error.code);
    if (!message) {
      // Only the code and status: the log must not collect learners' addresses.
      // eslint-disable-next-line no-console
      console.error("sign-up failed", { code: error.code, status: error.status });
    }
    return context.redirect(backWithError(message ?? "Nie udało się założyć konta. Spróbuj ponownie."));
  }

  // Supabase signs the learner in at once unless e-mail confirmation is switched on in the project.
  return context.redirect(data.session ? "/sets" : "/auth/confirm-email");
};
