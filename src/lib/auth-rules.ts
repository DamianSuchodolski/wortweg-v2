// Rules and messages of the account forms, shared by the React forms and the endpoints in src/pages/api/auth:
// the check in the browser is only a convenience, the server repeats it.

export const MIN_PASSWORD_LENGTH = 6;
/** Supabase refuses a longer password; the limit is in bytes, so a letter such as "ą" counts twice. */
const MAX_PASSWORD_BYTES = 72;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailError(email: string): string | undefined {
  if (!email.trim()) return "Podaj adres e-mail.";
  if (!EMAIL_PATTERN.test(email.trim())) return "Podaj poprawny adres e-mail.";
  return undefined;
}

export function passwordError(password: string): string | undefined {
  return password ? undefined : "Podaj hasło.";
}

/** Rules for a password being set; an existing password is only checked by signing in. */
export function newPasswordError(password: string): string | undefined {
  if (!password) return "Podaj hasło.";
  if (password.length < MIN_PASSWORD_LENGTH) return `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return "Hasło jest za długie.";
  return undefined;
}

export function confirmationError(password: string, confirmation: string): string | undefined {
  if (!confirmation) return "Powtórz hasło.";
  return password === confirmation ? undefined : "Hasła nie są takie same.";
}

const AUTH_MESSAGES = new Map([
  ["invalid_credentials", "Nieprawidłowy e-mail lub hasło."],
  ["user_already_exists", "Konto z tym adresem już istnieje. Zaloguj się."],
  ["email_exists", "Konto z tym adresem już istnieje. Zaloguj się."],
  ["email_address_invalid", "Podaj poprawny adres e-mail."],
  // Also covers a password that is too long, but that is checked before Supabase is asked.
  ["validation_failed", "Podaj poprawny adres e-mail."],
  ["weak_password", "Hasło jest za słabe. Wybierz inne."],
  ["email_not_confirmed", "Najpierw potwierdź adres e-mail — link jest w wiadomości od nas."],
  ["over_request_rate_limit", "Za dużo prób. Odczekaj kilka minut i spróbuj ponownie."],
]);

/** Polish message for a Supabase auth error code; undefined when the learner cannot do anything about it. */
export function authErrorMessage(code: string | undefined): string | undefined {
  return AUTH_MESSAGES.get(code ?? "");
}
