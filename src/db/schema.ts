import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { EstimateInput, EstimateResult } from "@/lib/estimate";
import type { RateCard, Unit } from "@/lib/rates";
import type { Locale, QuotationStatus } from "@/lib/validation";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const paise = (name: string) => bigint(name, { mode: "number" });

// ---------- Login (shape set by Better Auth) ----------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.identifier)],
);

// ---------- Business data ----------
// Every table has org_id. Links between tables include org_id, so the database itself
// refuses a row that points at another organisation's record.

export const organisation = pgTable("organisation", {
  id: id(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  address: text("address").notNull().default(""),
  gstin: text("gstin").notNull().default(""),
  /** data: URL of a checked PNG or JPEG */
  logo: text("logo"),
  language: text("language").$type<Locale>().notNull().default("ta"),
  lastQuotationNumber: integer("last_quotation_number").notNull().default(0),
  createdAt: createdAt(),
});

const orgId = () =>
  uuid("org_id")
    .notNull()
    .references(() => organisation.id, { onDelete: "cascade" });

export const member = pgTable(
  "member",
  {
    id: id(),
    orgId: orgId(),
    /** Unique: one organisation per login for now. */
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").$type<"owner" | "staff">().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.orgId)],
);

export const rateCard = pgTable("rate_card", {
  orgId: orgId().primaryKey(),
  values: jsonb("values").$type<RateCard>().notNull(),
  /** False until the contractor saves their own rates. */
  customised: boolean("customised").notNull().default(false),
  updatedAt: updatedAt(),
});

export const client = pgTable(
  "client",
  {
    id: id(),
    orgId: orgId(),
    name: text("name").notNull(),
    phone: text("phone").notNull().default(""),
    address: text("address").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [unique().on(t.orgId, t.id)],
);

export const project = pgTable(
  "project",
  {
    id: id(),
    orgId: orgId(),
    clientId: uuid("client_id").notNull(),
    name: text("name").notNull(),
    siteAddress: text("site_address").notNull().default(""),
    areaPerFloor: integer("area_per_floor"),
    floors: integer("floors"),
    status: text("status").$type<"active" | "completed" | "stopped">().notNull().default("active"),
    createdAt: createdAt(),
  },
  (t) => [
    unique().on(t.orgId, t.id),
    foreignKey({ columns: [t.orgId, t.clientId], foreignColumns: [client.orgId, client.id] }),
  ],
);

export const estimate = pgTable(
  "estimate",
  {
    id: id(),
    orgId: orgId(),
    projectId: uuid("project_id"),
    input: jsonb("input").$type<EstimateInput>().notNull(),
    result: jsonb("result").$type<EstimateResult>().notNull(),
    /** Rates used at the time. Later rate edits do not touch this. */
    rates: jsonb("rates").$type<RateCard>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique().on(t.orgId, t.id),
    foreignKey({ columns: [t.orgId, t.projectId], foreignColumns: [project.orgId, project.id] }),
  ],
);

export const quotation = pgTable(
  "quotation",
  {
    id: id(),
    orgId: orgId(),
    number: integer("number").notNull(),
    clientId: uuid("client_id").notNull(),
    estimateId: uuid("estimate_id"),
    language: text("language").$type<Locale>().notNull(),
    status: text("status").$type<QuotationStatus>().notNull().default("draft"),
    subject: text("subject").notNull(),
    notes: text("notes").notNull().default(""),
    gstPercent: integer("gst_percent").notNull().default(0),
    subtotalPaise: paise("subtotal_paise").notNull(),
    gstPaise: paise("gst_paise").notNull(),
    totalPaise: paise("total_paise").notNull(),
    /** Rate card copied from the estimate, when there was one. Item rates live on the items. */
    rates: jsonb("rates").$type<RateCard>(),
    shareToken: text("share_token").unique(),
    shareExpiresAt: timestamp("share_expires_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique().on(t.orgId, t.id),
    unique().on(t.orgId, t.number),
    foreignKey({ columns: [t.orgId, t.clientId], foreignColumns: [client.orgId, client.id] }),
    foreignKey({ columns: [t.orgId, t.estimateId], foreignColumns: [estimate.orgId, estimate.id] }),
    check("quotation_total", sql`${t.totalPaise} = ${t.subtotalPaise} + ${t.gstPaise}`),
  ],
);

export const quotationItem = pgTable(
  "quotation_item",
  {
    id: id(),
    orgId: orgId(),
    quotationId: uuid("quotation_id").notNull(),
    position: integer("position").notNull(),
    description: text("description").notNull(),
    unit: text("unit").$type<Unit>().notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
    ratePaise: paise("rate_paise").notNull(),
    amountPaise: paise("amount_paise").notNull(),
  },
  (t) => [
    unique().on(t.quotationId, t.position),
    foreignKey({
      columns: [t.orgId, t.quotationId],
      foreignColumns: [quotation.orgId, quotation.id],
    }).onDelete("cascade"),
  ],
);
