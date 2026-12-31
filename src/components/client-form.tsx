"use client";

import { useT } from "@/i18n/client";
import { saveClient } from "@/server/actions";
import { ActionForm, TextField } from "./form";

export function ClientForm({
  client,
}: {
  client?: { id: string; name: string; phone: string; address: string };
}) {
  const t = useT();
  return (
    <ActionForm
      action={saveClient.bind(null, client?.id ?? null)}
      submitLabel={client ? t.common.save : t.clients.add}
      resetOnSave={!client}
    >
      <TextField label={t.clients.name} name="name" defaultValue={client?.name} maxLength={120} autoComplete="off" />
      <TextField label={t.clients.phone} name="phone" type="tel" defaultValue={client?.phone} optional autoComplete="off" />
      <TextField label={t.clients.address} name="address" defaultValue={client?.address} optional multiline />
    </ActionForm>
  );
}
