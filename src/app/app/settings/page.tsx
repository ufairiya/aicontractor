import { ActionForm, TextField } from "@/components/form";
import { RatesForm } from "@/components/rates-form";
import { SignOutButton } from "@/components/sign-out";
import { db } from "@/db";
import { getT } from "@/i18n/server";
import { saveProfile } from "@/server/actions";
import { getRateCard } from "@/server/data";
import { requireOrg } from "@/server/session";

export default async function SettingsPage() {
  const org = await requireOrg();
  const [t, card] = await Promise.all([getT(), getRateCard(db, org.id)]);
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <section className="panel space-y-4">
        <h1 className="text-2xl">{t.rates.title}</h1>
        {!card.customised && <p className="border-l-4 border-stop pl-3">{t.rates.warning}</p>}
        <RatesForm rates={card.values} />
      </section>
      <div className="space-y-6">
        <section className="panel space-y-4">
          <h2 className="text-2xl">{t.profile.title}</h2>
          <ActionForm action={saveProfile} submitLabel={t.common.save}>
            <TextField label={t.profile.name} name="name" defaultValue={org.name} maxLength={120} />
            <TextField label={t.profile.phone} name="phone" type="tel" defaultValue={org.phone} />
            <TextField label={t.profile.address} name="address" defaultValue={org.address} optional multiline />
            <TextField label={t.profile.gstin} name="gstin" defaultValue={org.gstin} optional maxLength={15} />
            <label className="block">
              <span className="label">{t.profile.language}</span>
              <select name="language" defaultValue={org.language} className="field">
                <option value="ta">தமிழ்</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="block">
              <span className="label">
                {t.profile.logo} <span className="font-normal text-muted">({t.common.optional})</span>
              </span>
              <input type="file" name="logo" accept="image/png,image/jpeg" className="w-full" />
              <span className="mt-1 block text-sm text-muted">{t.profile.logoHint}</span>
            </label>
            {org.logo && (
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- small data: URL, nothing to optimise */}
                <img src={org.logo} alt={t.profile.logo} className="max-h-16 max-w-32" />
                <label className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" name="removeLogo" className="size-5" />
                  {t.profile.removeLogo}
                </label>
              </div>
            )}
          </ActionForm>
        </section>
        <SignOutButton />
      </div>
    </div>
  );
}
