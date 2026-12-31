import Link from "next/link";
import { db } from "@/db";
import { getT } from "@/i18n/server";
import { formatRupees } from "@/lib/money";
import { listQuotations } from "@/server/data";
import { requireOrg } from "@/server/session";

export default async function QuotationsPage() {
  const org = await requireOrg();
  const [t, quotations] = await Promise.all([getT(), listQuotations(db, org.id)]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{t.quotations.title}</h1>
        {quotations.length > 0 && (
          <Link href="/app/quotations/new" className="btn-main">
            {t.quotations.new}
          </Link>
        )}
      </div>
      {quotations.length === 0 ? (
        <div className="space-y-4">
          <p>{t.quotations.empty}</p>
          <Link href="/app" className="btn-main">
            {t.quotations.startEstimate}
          </Link>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-lg bg-white">
          {quotations.map((q) => (
            <li key={q.id} className="border-b border-line last:border-0">
              <Link
                href={`/app/quotations/${q.id}`}
                className="grid grid-cols-[1fr_auto] gap-x-4 px-4 py-3 hover:bg-tarp-pale"
              >
                <span className="font-semibold">{q.clientName}</span>
                <span className="text-right font-semibold">{formatRupees(q.totalPaise)}</span>
                <span className="text-muted">
                  {q.number}. {q.subject}
                </span>
                <span className="text-right text-muted">{t.quotations.statuses[q.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
