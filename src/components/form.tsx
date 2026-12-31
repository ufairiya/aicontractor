"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { ErrorKey } from "@/i18n";
import { useT } from "@/i18n/client";
import { LOGO_MAX_BYTES } from "@/lib/config";
import { runAction } from "@/lib/run-action";
import type { ActionState } from "@/server/actions";

export function FormError({ error }: { error?: ErrorKey }) {
  const t = useT();
  return error ? (
    <p role="alert" className="font-medium text-stop">
      {t.errors[error]}
    </p>
  ) : null;
}

/**
 * Runs a server action without clearing what the user typed when it fails.
 * (React resets forms that use the action attribute, even after an error.)
 */
export function ActionForm({
  action,
  submitLabel,
  resetOnSave = false,
  children,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submitLabel: string;
  resetOnSave?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const [state, submit, pending] = useActionState(
    (previous: ActionState, form: FormData) => runAction(() => action(previous, form)),
    {},
  );
  const [fileTooBig, setFileTooBig] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.saved && resetOnSave) formRef.current?.reset();
  }, [state, resetOnSave]);
  return (
    <form
      ref={formRef}
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        // Checked here too, because Next.js rejects large uploads before our server code runs.
        const tooBig = [...form.values()].some((v) => v instanceof File && v.size > LOGO_MAX_BYTES);
        setFileTooBig(tooBig);
        if (!tooBig) startTransition(() => submit(form));
      }}
    >
      {children}
      <FormError error={fileTooBig ? "logo" : state.error} />
      <div className="flex items-center gap-4">
        <button className="btn-main" disabled={pending}>
          {pending ? t.common.saving : submitLabel}
        </button>
        {state.saved && !pending && !fileTooBig && <p role="status">{t.common.saved}</p>}
      </div>
    </form>
  );
}

export function TextField({
  label,
  name,
  defaultValue = "",
  optional = false,
  multiline = false,
  ...rest
}: {
  label: string;
  name: string;
  defaultValue?: string;
  optional?: boolean;
  multiline?: boolean;
  type?: string;
  inputMode?: "tel" | "decimal";
  autoComplete?: string;
  maxLength?: number;
}) {
  const t = useT();
  return (
    <label className="block">
      <span className="label">
        {label}
        {optional && <span className="font-normal text-muted"> ({t.common.optional})</span>}
      </span>
      {multiline ? (
        <textarea name={name} defaultValue={defaultValue} rows={3} className="field" maxLength={500} />
      ) : (
        <input name={name} defaultValue={defaultValue} required={!optional} className="field" {...rest} />
      )}
    </label>
  );
}
