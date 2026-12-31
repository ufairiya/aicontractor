import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { getQuotation } from "@/server/data";
import { requireOrg } from "@/server/session";

/** The quotation in the address, or a 404 if it is not this organisation's. */
export async function loadQuotation(params: Promise<{ id: string }>) {
  const org = await requireOrg();
  const id = z.uuid().safeParse((await params).id);
  const full = id.success ? await getQuotation(db, org.id, id.data) : null;
  return full ?? notFound();
}
