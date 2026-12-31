import { Estimator } from "@/components/estimator";
import { db } from "@/db";
import { getT } from "@/i18n/server";
import { getRateCard } from "@/server/data";
import { requireOrg } from "@/server/session";

export default async function EstimatePage() {
  const org = await requireOrg();
  const [t, card] = await Promise.all([getT(), getRateCard(db, org.id)]);
  return (
    <>
      <h1 className="mb-5 text-2xl">{t.estimate.title}</h1>
      <Estimator rates={card.values} sample={!card.customised} signedIn />
    </>
  );
}
