import { useState } from "react";
import { Mail, Lock, UserPlus } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { PasswordToggle } from "@/components/auth/PasswordToggle";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";
import { useFormErrors } from "@/components/hooks/useFormErrors";
import { MIN_PASSWORD_LENGTH, confirmationError, emailError, newPasswordError } from "@/lib/auth-rules";

interface Props {
  serverError?: string | null;
}

export default function SignUpForm({ serverError }: Props) {
  const [passwordLength, setPasswordLength] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { errors, clearError, handleSubmit } = useFormErrors(
    ["email", "password", "confirmPassword"],
    ({ email, password, confirmPassword }) => ({
      email: emailError(email),
      password: newPasswordError(password),
      confirmPassword: confirmationError(password, confirmPassword),
    }),
  );

  const missing = MIN_PASSWORD_LENGTH - passwordLength;
  const passwordHint =
    passwordLength > 0 && missing > 0 ? (
      <p className="mt-1 text-xs text-blue-100/50">
        Brakuje jeszcze {missing} {missing === 1 ? "znaku" : "znaków"}.
      </p>
    ) : undefined;

  return (
    <form method="POST" action="/api/auth/signup" className="space-y-4" onSubmit={handleSubmit} noValidate>
      <FormField
        id="email"
        type="email"
        label="Adres e-mail"
        onInput={() => {
          clearError("email");
        }}
        placeholder="np. anna@example.com"
        autoComplete="email"
        error={errors.email}
        icon={<Mail className="size-4" />}
      />

      <FormField
        id="password"
        label="Hasło"
        type={showPassword ? "text" : "password"}
        onInput={(value) => {
          setPasswordLength(value.length);
          clearError("password");
        }}
        placeholder={`Co najmniej ${MIN_PASSWORD_LENGTH} znaków`}
        autoComplete="new-password"
        error={errors.password}
        hint={passwordHint}
        icon={<Lock className="size-4" />}
        endContent={
          <PasswordToggle
            visible={showPassword}
            onToggle={() => {
              setShowPassword(!showPassword);
            }}
          />
        }
      />

      <FormField
        id="confirmPassword"
        label="Powtórz hasło"
        type={showConfirmPassword ? "text" : "password"}
        onInput={() => {
          clearError("confirmPassword");
        }}
        autoComplete="new-password"
        error={errors.confirmPassword}
        icon={<Lock className="size-4" />}
        endContent={
          <PasswordToggle
            visible={showConfirmPassword}
            onToggle={() => {
              setShowConfirmPassword(!showConfirmPassword);
            }}
          />
        }
      />

      <ServerError message={serverError} />

      <SubmitButton icon={<UserPlus className="size-4" />}>Załóż konto</SubmitButton>
    </form>
  );
}
