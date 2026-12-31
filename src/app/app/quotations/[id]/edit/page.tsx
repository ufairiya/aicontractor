import { redirect } from "next/navigation";
import { QuotationForm } from "@/components/quotation-form";
import { db } from "@/db";
import { getT } from "@/i18n/server";
import { paiseToInput } from "@/lib/money";
import { listClients } from "@/server/data";
import { loadQuotation } from "../load";

export default async function EditQuotationPage({ params }: PageProps<"/app/quotations/[id]/edit">) {
  const { quotation, items } = await loadQuotation(params);
  if (quotation.status === "accepted") redirect(`/app/quotations/${quotation.id}`);
  const [t, clients] = await Promise.all([getT(), listClients(db, quotation.orgId)]);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl">{t.quotations.editTitle}</h1>
      <QuotationForm
        clients={clients.map(({ id, name }) => ({ id, name }))}
        draft={{
          // Listed one by one so nothing private, such as the share token, reaches the browser.
          id: quotation.id,
          estimateId: quotation.estimateId,
          clientId: quotation.clientId,
          language: quotation.language,
          subject: quotation.subject,
          notes: quotation.notes,
          gstPercent: quotation.gstPercent,
          items: items.map((item) => ({
            description: item.description,
            unit: item.unit,
            quantity: String(Number(item.quantity)),
            rate: paiseToInput(item.ratePaise),
          })),
        }}
      />
    </div>
  );
}
