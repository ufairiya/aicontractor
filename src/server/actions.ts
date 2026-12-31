"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { getDictionary, LOCALE_COOKIE, type ErrorKey } from "@/i18n";
import { getLocale } from "@/i18n/server";
import { LOGO_MAX_BYTES, SHARE_LINK_DAYS } from "@/lib/config";
import { estimateInputSchema, type EstimateInput } from "@/lib/estimate";
import { formatRupees } from "@/lib/money";
import { whatsAppUrl } from "@/lib/phone";
import { rateCardSchema, type RateCard } from "@/lib/rates";
import {
  clientSchema,
  LOCALES,
  profileSchema,
  QUOTATION_STATUSES,
  quotationSchema,
  type QuotationInput,
} from "@/lib/validation";
import * as data from "./data";
import { env } from "./env";
import { logoToDataUrl } from "./logo";
import { getUser, requireOrg } from "./session";

export type ActionState = { error?: ErrorKey; saved?: boolean };

/** Picks the most useful message for a failed form. */
function errorFor(error: z.ZodError): ErrorKey {
  const fields = error.issues.map((issue) => issue.path[0]);
  if (fields.includes("phone")) return "phone";
  if (fields.includes("gstin")) return "gstin";
  if (fields.includes("items")) return "items";
  if (fields.includes("newClient")) {
    return error.issues.some((issue) => issue.path[1] === "phone") ? "phone" : "client";
  }
  return "invalid";
}

const uuid = z.uuid();
const field = (form: FormData, name: string) => String(form.get(name) ?? "");

export async function setLanguage(form: FormData) {
  const locale = z.enum(LOCALES).parse(form.get("locale"));
  (await cookies()).set(LOCALE_COOKIE, locale, {
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
  });
  revalidatePath("/", "layout");
}

export async function setupOrganisation(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (await data.getOrganisationForUser(db, user.id)) redirect("/app");

  const parsed = profileSchema.pick({ name: true, phone: true }).safeParse({
    name: field(form, "name"),
    phone: field(form, "phone"),
  });
  if (!parsed.success) return { error: errorFor(parsed.error) };
  await data.createOrganisation(db, user.id, { ...parsed.data, language: await getLocale() });
  redirect("/app");
}

export async function saveProfile(_: ActionState, form: FormData): Promise<ActionState> {
  const org = await requireOrg();
  const parsed = profileSchema.safeParse({
    name: field(form, "name"),
    phone: field(form, "phone"),
    address: field(form, "address"),
    gstin: field(form, "gstin"),
    language: field(form, "language"),
  });
  if (!parsed.success) return { error: errorFor(parsed.error) };

  let logo: string | null | undefined; // undefined leaves the saved logo as it is
  const file = form.get("logo");
  if (file instanceof File && file.size > 0) {
    if (file.size > LOGO_MAX_BYTES) return { error: "logo" };
    logo = logoToDataUrl(new Uint8Array(await file.arrayBuffer()));
    if (!logo) return { error: "logo" };
  } else if (form.get("removeLogo")) {
    logo = null;
  }
  await data.updateProfile(db, org.id, { ...parsed.data, logo });
  revalidatePath("/app", "layout");
  return { saved: true };
}

export async function saveRates(values: RateCard): Promise<ActionState> {
  const org = await requireOrg();
  const parsed = rateCardSchema.safeParse(values);
  if (!parsed.success) return { error: "invalid" };
  await data.saveRateCard(db, org.id, parsed.data);
  revalidatePath("/app", "layout");
  return { saved: true };
}

export async function saveClient(
  id: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const org = await requireOrg();
  const parsed = clientSchema.safeParse({
    name: field(form, "name"),
    phone: field(form, "phone"),
    address: field(form, "address"),
  });
  if (!parsed.success) return { error: errorFor(parsed.error) };
  try {
    if (id) await data.updateClient(db, org.id, uuid.parse(id), parsed.data);
    else await data.createClient(db, org.id, parsed.data);
  } catch (error) {
    if (error instanceof data.NotFoundError) return { error: "notFound" };
    throw error;
  }
  revalidatePath("/app", "layout");
  return { saved: true };
}

export async function startQuotation(input: EstimateInput) {
  const org = await requireOrg();
  const estimate = await data.createEstimate(db, org.id, estimateInputSchema.parse(input));
  redirect(`/app/quotations/new?estimate=${estimate.id}`);
}

export async function saveQuotation(
  id: string | null,
  input: QuotationInput,
): Promise<ActionState> {
  const org = await requireOrg();
  const parsed = quotationSchema.safeParse(input);
  if (!parsed.success) return { error: errorFor(parsed.error) };
  if (!parsed.data.clientId && !parsed.data.newClient) return { error: "client" };

  let savedId = id;
  try {
    if (id) await data.updateQuotation(db, org.id, uuid.parse(id), parsed.data);
    else savedId = (await data.createQuotation(db, org.id, parsed.data)).id;
  } catch (error) {
    if (error instanceof data.NotFoundError) return { error: "notFound" };
    if (error instanceof data.LockedError) return { error: "invalid" };
    throw error;
  }
  revalidatePath("/app", "layout");
  redirect(`/app/quotations/${savedId}`);
}

export async function changeStatus(id: string, form: FormData) {
  const org = await requireOrg();
  const status = z.enum(QUOTATION_STATUSES).parse(form.get("status"));
  await data.setQuotationStatus(db, org.id, uuid.parse(id), status);
  revalidatePath("/app", "layout");
}

export async function sendOnWhatsApp(id: string) {
  const org = await requireOrg();
  const full = await data.getQuotation(db, org.id, uuid.parse(id));
  if (!full) throw new data.NotFoundError();

  const token = await data.shareQuotation(
    db,
    org.id,
    id,
    randomBytes(24).toString("base64url"),
    new Date(Date.now() + SHARE_LINK_DAYS * 24 * 60 * 60 * 1000),
  );
  revalidatePath("/app", "layout");
  const message = getDictionary(full.quotation.language).doc.message({
    client: full.client.name,
    business: org.name,
    number: full.quotation.number,
    total: formatRupees(full.quotation.totalPaise),
    link: new URL(`/s/${token}`, env.BETTER_AUTH_URL).href,
  });
  redirect(whatsAppUrl(message, full.client.phone));
}
