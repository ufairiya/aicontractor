"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ErrorKey } from "@/i18n";
import { useT } from "@/i18n/client";
import { authClient } from "@/lib/auth-client";
import { FormError, TextField } from "./form";

function errorKey(error: { code?: string; status?: number }): ErrorKey {
  if (error.status === 429) return "tooMany";
  if (error.code?.startsWith("USER_ALREADY_EXISTS")) return "emailTaken";
  if (error.code === "PASSWORD_TOO_SHORT") return "passwordShort";
  if (error.code === "INVALID_EMAIL_OR_PASSWORD") return "credentials";
  return error.status === 400 ? "invalid" : "unexpected";
}

/** Goes through the Better Auth endpoint, which limits repeated attempts. */
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<ErrorKey>();
  const [pending, setPending] = useState(false);
  const signup = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    if (signup && password.length < 10) return setError("passwordShort");
    setError(undefined);
    setPending(true);
    try {
      const { error } = signup
        ? await authClient.signUp.email({ name: String(form.get("name")), email, password })
        : await authClient.signIn.email({ email, password });
      if (!error) {
        router.push("/app");
        router.refresh();
        return;
      }
      setError(errorKey(error));
    } catch {
      setError("unexpected");
    }
    setPending(false);
  }

  return (
    <div className="space-y-5">
      <h1 className="text-3xl">{signup ? t.auth.signUpTitle : t.auth.signInTitle}</h1>
      <form onSubmit={submit} className="space-y-4">
        {signup && <TextField label={t.auth.name} name="name" autoComplete="name" maxLength={100} />}
        <TextField label={t.auth.email} name="email" type="email" autoComplete="email" />
        <div>
          <TextField
            label={t.auth.password}
            name="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            maxLength={128}
          />
          {signup && <p className="mt-1 text-sm text-muted">{t.auth.passwordHint}</p>}
        </div>
        <FormError error={error} />
        <button className="btn-main w-full" disabled={pending}>
          {pending ? t.auth.working : signup ? t.common.signUp : t.common.signIn}
        </button>
      </form>
      <p>
        {signup ? t.auth.haveAccount : t.auth.noAccount}{" "}
        <Link href={signup ? "/login" : "/signup"} className="link">
          {signup ? t.common.signIn : t.common.signUp}
        </Link>
      </p>
    </div>
  );
}
