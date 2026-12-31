import { redirect } from "next/navigation";
import { ActionForm, TextField } from "@/components/form";
import { Header } from "@/components/header";
import { getT } from "@/i18n/server";
import { setupOrganisation } from "@/server/actions";
import { getMembership, getUser } from "@/server/session";

export default async function SetupPage() {
  if (!(await getUser())) redirect("/login");
  if (await getMembership()) redirect("/app");
  const t = await getT();
  return (
    <>
      <Header home="/setup" />
      <main className="mx-auto max-w-md space-y-5 px-4 py-8">
        <h1 className="text-3xl">{t.setup.title}</h1>
        <p>{t.setup.lead}</p>
        <ActionForm action={setupOrganisation} submitLabel={t.setup.submit}>
          <TextField label={t.profile.name} name="name" autoComplete="organization" maxLength={120} />
          <TextField label={t.profile.phone} name="phone" type="tel" inputMode="tel" autoComplete="tel" />
        </ActionForm>
      </main>
    </>
  );
}
