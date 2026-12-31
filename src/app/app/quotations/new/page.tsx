import { notFound } from "next/navigation";
import { z } from "zod";
import { QuotationForm, type DocumentText } from "@/components/quotation-form";
import { db } from "@/db";
import { getDictionary } from "@/i18n";
import { getT } from "@/i18n/server";
import { formatNumber, paiseToInput } from "@/lib/money";
import type { Locale } from "@/lib/validation";
import { getEstimate, listClients } from "@/server/data";
import { requireOrg } from "@/server/session";

export default async function NewQuotationPage({ searchParams }: PageProps<"/app/quotations/new">) {
  const org = await requireOrg();
  const param = (await searchParams).estimate;
  const estimateId = param === undefined ? null : z.uuid().safeParse(param).data;
  if (estimateId === undefined) notFound();
  const [t, clients, estimate] = await Promise.all([
    getT(),
    listClients(db, org.id),
    estimateId ? getEstimate(db, org.id, estimateId) : null,
  ]);
  if (estimateId && !estimate) notFound();

  const textIn = (locale: Locale): DocumentText => {
    const d = getDictionary(locale);
    if (!estimate) return { subject: "", notes: d.doc.defaultTerms, firstItem: "" };
    const { floors, quality } = estimate.input;
    return {
      subject: d.doc.defaultSubject(formatNumber(estimate.result.totalArea), d.estimate.floorNames[floors - 1]),
      notes: d.doc.defaultTerms,
      firstItem: d.doc.defaultItem(d.estimate.qualities[quality]),
    };
  };
  const suggested = { ta: textIn("ta"), en: textIn("en") };
  const text = suggested[org.language];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl">{t.quotations.new}</h1>
      <QuotationForm
        clients={clients.map(({ id, name }) => ({ id, name }))}
        suggested={suggested}
        draft={{
          id: null,
          estimateId,
          clientId: null,
          language: org.language,
          subject: text.subject,
          notes: text.notes,
          gstPercent: 0,
          items: [
            {
              description: text.firstItem,
              unit: "sqft",
              quantity: estimate ? String(estimate.result.totalArea) : "",
              rate: estimate ? paiseToInput(estimate.rates.costPerSqft[estimate.input.quality]) : "",
            },
          ],
        }}
      />
    </div>
  );
}
