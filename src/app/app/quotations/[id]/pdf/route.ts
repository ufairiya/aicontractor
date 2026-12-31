import { z } from "zod";
import { db } from "@/db";
import { getQuotation } from "@/server/data";
import { quotationPdfResponse } from "@/server/pdf/render";
import { requireOrg } from "@/server/session";

export async function GET(_: Request, { params }: RouteContext<"/app/quotations/[id]/pdf">) {
  const org = await requireOrg();
  const id = z.uuid().safeParse((await params).id);
  const quotation = id.success ? await getQuotation(db, org.id, id.data) : null;
  if (!quotation) return new Response("Not found", { status: 404 });
  return quotationPdfResponse(quotation);
}
