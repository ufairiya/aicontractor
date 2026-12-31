import { z } from "zod";

export const QUALITIES = ["basic", "standard", "premium"] as const;
export type Quality = (typeof QUALITIES)[number];

export const MATERIALS = ["cement", "steel", "sand", "aggregate", "bricks"] as const;
export type Material = (typeof MATERIALS)[number];

export const UNITS = ["sqft", "cft", "rft", "bag", "kg", "nos", "day", "ls"] as const;
export type Unit = (typeof UNITS)[number];

export const MATERIAL_UNIT: Record<Material, Unit> = {
  cement: "bag",
  steel: "kg",
  sand: "cft",
  aggregate: "cft",
  bricks: "nos",
};

const paise = z.number().int().min(0).max(100_000_000_00);
const materialRate = z.object({
  /** Thumb rule: quantity needed for one sq.ft of built-up area. */
  perSqft: z.number().min(0).max(1000),
  ratePaise: paise,
});

export const rateCardSchema = z.object({
  costPerSqft: z.object({ basic: paise, standard: paise, premium: paise }),
  /** The cost range shown is the total plus or minus this percentage. */
  rangePercent: z.number().int().min(0).max(50),
  materials: z.object({
    cement: materialRate,
    steel: materialRate,
    sand: materialRate,
    aggregate: materialRate,
    bricks: materialRate,
  }),
});
export type RateCard = z.infer<typeof rateCardSchema>;

/**
 * SAMPLE VALUES, not market rates. Common thumb rules for a framed house, with round prices.
 * The screens say so, and each contractor is asked to enter their own.
 */
export const SAMPLE_RATES: RateCard = {
  costPerSqft: { basic: 2000_00, standard: 2400_00, premium: 3000_00 },
  rangePercent: 8,
  materials: {
    cement: { perSqft: 0.4, ratePaise: 420_00 },
    steel: { perSqft: 4, ratePaise: 70_00 },
    sand: { perSqft: 1.8, ratePaise: 60_00 },
    aggregate: { perSqft: 1.35, ratePaise: 45_00 },
    bricks: { perSqft: 8, ratePaise: 10_00 },
  },
};
