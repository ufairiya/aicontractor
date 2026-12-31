import { and, desc, eq, gt, sql } from "drizzle-orm";
import * as s from "@/db/schema";
import type { Db } from "@/db/types";
import { calculateEstimate, type EstimateInput } from "@/lib/estimate";
import { lineAmount, percentOf } from "@/lib/money";
import { SAMPLE_RATES, type RateCard } from "@/lib/rates";
import type {
  ClientInput,
  Locale,
  ProfileInput,
  QuotationInput,
  QuotationStatus,
} from "@/lib/validation";

/**
 * All reads and writes of business data. Every function takes the caller's organisation id,
 * which must come from the session (see session.ts), and filters on it.
 * A record from another organisation behaves exactly like one that does not exist.
 */

export class NotFoundError extends Error {}
export class LockedError extends Error {}

// ---------- Organisation ----------

export async function createOrganisation(
  db: Db,
  userId: string,
  input: { name: string; phone: string; language: Locale },
) {
  return db.transaction(async (tx) => {
    const [org] = await tx.insert(s.organisation).values(input).returning();
    await tx.insert(s.member).values({ orgId: org.id, userId, role: "owner" });
    await tx.insert(s.rateCard).values({ orgId: org.id, values: SAMPLE_RATES });
    return org;
  });
}

export async function getOrganisationForUser(db: Db, userId: string) {
  const [row] = await db
    .select({ org: s.organisation, role: s.member.role })
    .from(s.member)
    .innerJoin(s.organisation, eq(s.organisation.id, s.member.orgId))
    .where(eq(s.member.userId, userId));
  return row ?? null;
}

export async function updateProfile(
  db: Db,
  orgId: string,
  input: ProfileInput & { logo?: string | null },
) {
  await db.update(s.organisation).set(input).where(eq(s.organisation.id, orgId));
}

export async function getRateCard(db: Db, orgId: string) {
  const [row] = await db.select().from(s.rateCard).where(eq(s.rateCard.orgId, orgId));
  if (!row) throw new NotFoundError();
  return row;
}

export async function saveRateCard(db: Db, orgId: string, values: RateCard) {
  await db
    .update(s.rateCard)
    .set({ values, customised: true })
    .where(eq(s.rateCard.orgId, orgId));
}

// ---------- Clients ----------

export async function listClients(db: Db, orgId: string) {
  return db
    .select()
    .from(s.client)
    .where(eq(s.client.orgId, orgId))
    .orderBy(desc(s.client.createdAt));
}

export async function getClient(db: Db, orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(s.client)
    .where(and(eq(s.client.orgId, orgId), eq(s.client.id, id)));
  return row ?? null;
}

export async function createClient(db: Db, orgId: string, input: ClientInput) {
  const [row] = await db
    .insert(s.client)
    .values({ ...input, orgId })
    .returning();
  return row;
}

export async function updateClient(db: Db, orgId: string, id: string, input: ClientInput) {
  const rows = await db
    .update(s.client)
    .set(input)
    .where(and(eq(s.client.orgId, orgId), eq(s.client.id, id)))
    .returning({ id: s.client.id });
  if (rows.length === 0) throw new NotFoundError();
}

// ---------- Estimates ----------

/** Recalculates on the server with the saved rates. Totals from the browser are never trusted. */
export async function createEstimate(db: Db, orgId: string, input: EstimateInput) {
  const { values: rates } = await getRateCard(db, orgId);
  const [row] = await db
    .insert(s.estimate)
    .values({ orgId, input, rates, result: calculateEstimate(input, rates) })
    .returning();
  return row;
}

export async function getEstimate(db: Db, orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(s.estimate)
    .where(and(eq(s.estimate.orgId, orgId), eq(s.estimate.id, id)));
  return row ?? null;
}

// ---------- Quotations ----------

function priceItems(orgId: string, quotationId: string, items: QuotationInput["items"]) {
  return items.map((item, position) => ({
    orgId,
    quotationId,
    position,
    description: item.description,
    unit: item.unit,
    quantity: (item.quantityMilli / 1000).toFixed(3),
    ratePaise: item.ratePaise,
    amountPaise: lineAmount(item.quantityMilli, item.ratePaise),
  }));
}

export function quotationTotals(
  items: { quantityMilli: number; ratePaise: number }[],
  gstPercent: number,
) {
  const subtotalPaise = items.reduce(
    (sum, item) => sum + lineAmount(item.quantityMilli, item.ratePaise),
    0,
  );
  const gstPaise = percentOf(subtotalPaise, gstPercent);
  return { subtotalPaise, gstPaise, totalPaise: subtotalPaise + gstPaise };
}

/** Uses the chosen client if it belongs to this organisation, otherwise adds the new one. */
async function resolveClient(db: Db, orgId: string, input: QuotationInput) {
  if (input.clientId) {
    const existing = await getClient(db, orgId, input.clientId);
    if (existing) return existing.id;
  } else if (input.newClient) {
    return (await createClient(db, orgId, input.newClient)).id;
  }
  throw new NotFoundError();
}

export async function createQuotation(db: Db, orgId: string, input: QuotationInput) {
  return db.transaction(async (tx) => {
    const clientId = await resolveClient(tx, orgId, input);
    const source = input.estimateId ? await getEstimate(tx, orgId, input.estimateId) : null;
    if (input.estimateId && !source) throw new NotFoundError();

    // The row lock from this update keeps numbers unique when two people save at once.
    const [{ number }] = await tx
      .update(s.organisation)
      .set({ lastQuotationNumber: sql`${s.organisation.lastQuotationNumber} + 1` })
      .where(eq(s.organisation.id, orgId))
      .returning({ number: s.organisation.lastQuotationNumber });

    const [row] = await tx
      .insert(s.quotation)
      .values({
        orgId,
        number,
        clientId,
        estimateId: source?.id ?? null,
        rates: source?.rates ?? null,
        language: input.language,
        subject: input.subject,
        notes: input.notes,
        gstPercent: input.gstPercent,
        ...quotationTotals(input.items, input.gstPercent),
      })
      .returning();
    await tx.insert(s.quotationItem).values(priceItems(orgId, row.id, input.items));
    return row;
  });
}

export async function updateQuotation(db: Db, orgId: string, id: string, input: QuotationInput) {
  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ status: s.quotation.status })
      .from(s.quotation)
      .where(and(eq(s.quotation.orgId, orgId), eq(s.quotation.id, id)))
      .for("update");
    if (!current) throw new NotFoundError();
    if (current.status === "accepted") throw new LockedError();

    const clientId = await resolveClient(tx, orgId, input);
    await tx
      .update(s.quotation)
      .set({
        clientId,
        language: input.language,
        subject: input.subject,
        notes: input.notes,
        gstPercent: input.gstPercent,
        ...quotationTotals(input.items, input.gstPercent),
      })
      .where(and(eq(s.quotation.orgId, orgId), eq(s.quotation.id, id)));
    await tx
      .delete(s.quotationItem)
      .where(and(eq(s.quotationItem.orgId, orgId), eq(s.quotationItem.quotationId, id)));
    await tx.insert(s.quotationItem).values(priceItems(orgId, id, input.items));
  });
}

export async function setQuotationStatus(
  db: Db,
  orgId: string,
  id: string,
  status: QuotationStatus,
) {
  const rows = await db
    .update(s.quotation)
    .set({ status })
    .where(and(eq(s.quotation.orgId, orgId), eq(s.quotation.id, id)))
    .returning({ id: s.quotation.id });
  if (rows.length === 0) throw new NotFoundError();
}

export async function listQuotations(db: Db, orgId: string) {
  return db
    .select({
      id: s.quotation.id,
      number: s.quotation.number,
      subject: s.quotation.subject,
      status: s.quotation.status,
      totalPaise: s.quotation.totalPaise,
      clientName: s.client.name,
    })
    .from(s.quotation)
    .innerJoin(s.client, eq(s.client.id, s.quotation.clientId))
    .where(eq(s.quotation.orgId, orgId))
    .orderBy(desc(s.quotation.number));
}

export async function getQuotation(db: Db, orgId: string, id: string) {
  const [row] = await db
    .select({ quotation: s.quotation, client: s.client, org: s.organisation })
    .from(s.quotation)
    .innerJoin(s.client, eq(s.client.id, s.quotation.clientId))
    .innerJoin(s.organisation, eq(s.organisation.id, s.quotation.orgId))
    .where(and(eq(s.quotation.orgId, orgId), eq(s.quotation.id, id)));
  if (!row) return null;
  const items = await db
    .select()
    .from(s.quotationItem)
    .where(and(eq(s.quotationItem.orgId, orgId), eq(s.quotationItem.quotationId, id)))
    .orderBy(s.quotationItem.position);
  return { ...row, items };
}
export type FullQuotation = NonNullable<Awaited<ReturnType<typeof getQuotation>>>;

// ---------- Links sent to clients ----------

/** Marks a draft as sent and returns a working link token, extending the expiry each time. */
export async function shareQuotation(
  db: Db,
  orgId: string,
  id: string,
  newToken: string,
  expiresAt: Date,
) {
  const [row] = await db
    .update(s.quotation)
    .set({
      shareToken: sql`coalesce(${s.quotation.shareToken}, ${newToken})`,
      shareExpiresAt: expiresAt,
      status: sql`case when ${s.quotation.status} = 'draft' then 'sent' else ${s.quotation.status} end`,
    })
    .where(and(eq(s.quotation.orgId, orgId), eq(s.quotation.id, id)))
    .returning({ token: s.quotation.shareToken });
  if (!row?.token) throw new NotFoundError();
  return row.token;
}

/** The only lookup without an organisation id: the unguessable token stands in for it. */
export async function getSharedQuotation(db: Db, token: string, now = new Date()) {
  const [row] = await db
    .select({ id: s.quotation.id, orgId: s.quotation.orgId })
    .from(s.quotation)
    .where(and(eq(s.quotation.shareToken, token), gt(s.quotation.shareExpiresAt, now)));
  return row ? getQuotation(db, row.orgId, row.id) : null;
}
