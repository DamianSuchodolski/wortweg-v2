import { useState } from "react";
import { Mail, Lock, LogIn } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { PasswordToggle } from "@/components/auth/PasswordToggle";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";
import { useFormErrors } from "@/components/hooks/useFormErrors";
import { emailError, passwordError } from "@/lib/auth-rules";

interface Props {
  serverError?: string | null;
}

export default function SignInForm({ serverError }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const { errors, clearError, handleSubmit } = useFormErrors(["email", "password"], ({ email, password }) => ({
    email: emailError(email),
    password: passwordError(password),
  }));

  return (
    <form method="POST" action="/api/auth/signin" className="space-y-4" onSubmit={handleSubmit} noValidate>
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
        onInput={() => {
          clearError("password");
        }}
        autoComplete="current-password"
        error={errors.password}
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

      <ServerError message={serverError} />

      <SubmitButton icon={<LogIn className="size-4" />}>Zaloguj się</SubmitButton>
    </form>
  );
}
