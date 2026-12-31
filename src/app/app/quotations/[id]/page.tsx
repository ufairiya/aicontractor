import Link from "next/link";
import { SharePdfButton } from "@/components/share-pdf";
import { getDictionary } from "@/i18n";
import { getT } from "@/i18n/server";
import { formatNumber, formatRupees } from "@/lib/money";
import { QUOTATION_STATUSES } from "@/lib/validation";
import { changeStatus, sendOnWhatsApp } from "@/server/actions";
import { loadQuotation } from "./load";

export default async function QuotationPage({ params }: PageProps<"/app/quotations/[id]">) {
  const [t, { quotation, client, items }] = await Promise.all([getT(), loadQuotation(params)]);
  const units = getDictionary(quotation.language).units;
  const base = `/app/quotations/${quotation.id}`;
  const locked = quotation.status === "accepted";

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="panel space-y-4">
        <div>
          <h1 className="text-2xl">{t.quotations.number(quotation.number)}</h1>
          <p className="text-lg font-semibold">{client.name}</p>
          <p className="text-muted">{quotation.subject}</p>
        </div>
        <ul>
          {items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 border-b border-line py-3">
              <span>
                <span className="block whitespace-pre-line">{item.description}</span>
                <span className="text-muted">
                  {formatNumber(Number(item.quantity))} {units[item.unit]} × {formatRupees(item.ratePaise)}
                </span>
              </span>
              <span className="shrink-0">{formatRupees(item.amountPaise)}</span>
            </li>
          ))}
        </ul>
        <dl className="ml-auto max-w-sm space-y-1">
          {quotation.gstPercent > 0 && (
            <>
              <div className="flex justify-between">
                <dt>{t.quotations.subtotal}</dt>
                <dd>{formatRupees(quotation.subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>{t.quotations.gstAmount(quotation.gstPercent)}</dt>
                <dd>{formatRupees(quotation.gstPaise)}</dd>
              </div>
            </>
          )}
          <div className="flex justify-between text-xl font-bold">
            <dt>{t.quotations.total}</dt>
            <dd data-testid="total">{formatRupees(quotation.totalPaise)}</dd>
          </div>
        </dl>
        {quotation.notes && (
          <div>
            <h2 className="text-base">{t.quotations.notes}</h2>
            <p className="whitespace-pre-line text-muted">{quotation.notes}</p>
          </div>
        )}
      </section>

      <aside className="space-y-3">
        <form action={sendOnWhatsApp.bind(null, quotation.id)}>
          <button className="btn-main w-full">{t.quotations.sendWhatsApp}</button>
        </form>
        <p className="text-sm text-muted">{t.quotations.linkNote}</p>
        <SharePdfButton url={`${base}/pdf`} fileName={`quotation-${quotation.number}.pdf`} />
        <a href={`${base}/pdf`} target="_blank" className="btn-plain w-full">
          {t.quotations.openPdf}
        </a>
        <form action={changeStatus.bind(null, quotation.id)} className="pt-3">
          <label>
            <span className="label">{t.quotations.status}</span>
            <span className="flex gap-2">
              <select key={quotation.status} name="status" defaultValue={quotation.status} className="field">
                {QUOTATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t.quotations.statuses[status]}
                  </option>
                ))}
              </select>
              <button className="btn-plain">{t.common.save}</button>
            </span>
          </label>
        </form>
        {locked ? (
          <p className="text-muted">{t.quotations.acceptedLocked}</p>
        ) : (
          <Link href={`${base}/edit`} className="link inline-flex min-h-11 items-center">
            {t.quotations.editTitle}
          </Link>
        )}
      </aside>
    </div>
  );
}
