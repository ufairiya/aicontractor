import { db } from "@/db";
import { getDictionary } from "@/i18n";
import { getSharedQuotation } from "@/server/data";
import { quotationPdfResponse } from "@/server/pdf/render";

/** Opened by the contractor's client from WhatsApp, without login. */
export async function GET(_: Request, { params }: RouteContext<"/s/[token]">) {
  const quotation = await getSharedQuotation(db, (await params).token);
  if (!quotation) {
    const message = `${getDictionary("ta").errors.linkExpired}\n\n${getDictionary("en").errors.linkExpired}`;
    return new Response(message, {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
    });
  }
  return quotationPdfResponse(quotation);
}
