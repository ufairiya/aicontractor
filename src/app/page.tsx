import { redirect } from "next/navigation";
import { Estimator } from "@/components/estimator";
import { Header } from "@/components/header";
import { getT } from "@/i18n/server";
import { SAMPLE_RATES } from "@/lib/rates";
import { getUser } from "@/server/session";

export default async function LandingPage() {
  if (await getUser()) redirect("/app");
  const t = await getT();
  return (
    <>
      <Header home="/" />
      <main className="mx-auto max-w-5xl px-4 pt-4 pb-16">
        <h1 className="max-w-3xl text-3xl sm:text-5xl">{t.landing.title}</h1>
        <p className="mt-3 mb-8 max-w-2xl text-lg text-muted">{t.landing.lead}</p>
        <Estimator rates={SAMPLE_RATES} sample signedIn={false} />
      </main>
    </>
  );
}
