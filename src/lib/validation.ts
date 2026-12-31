import { z } from "zod";
import { UNITS } from "./rates";

export const LOCALES = ["ta", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const QUOTATION_STATUSES = ["draft", "sent", "accepted", "rejected"] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

const text = (max: number) => z.string().trim().max(max);
export const phoneSchema = text(20).regex(/^[+\d][\d\s-]{7,}$/);

export const clientSchema = z.object({
  name: text(120).min(1),
  phone: z.union([phoneSchema, z.literal("")]),
  address: text(500),
});
export type ClientInput = z.infer<typeof clientSchema>;

export const profileSchema = z.object({
  name: text(120).min(1),
  phone: phoneSchema,
  address: text(500),
  gstin: z.union([
    z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/),
    z.literal(""),
  ]),
  language: z.enum(LOCALES),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const quotationItemSchema = z.object({
  description: text(500).min(1),
  unit: z.enum(UNITS),
  quantityMilli: z.number().int().min(1).max(999_999_999_999),
  ratePaise: z.number().int().min(0).max(99_999_999_999),
});

export const quotationSchema = z.object({
  clientId: z.uuid().nullable(),
  newClient: clientSchema.nullable(),
  estimateId: z.uuid().nullable(),
  language: z.enum(LOCALES),
  subject: text(200).min(1),
  notes: text(3000),
  gstPercent: z.number().int().min(0).max(40),
  items: z.array(quotationItemSchema).min(1).max(100),
});
export type QuotationInput = z.infer<typeof quotationSchema>;
