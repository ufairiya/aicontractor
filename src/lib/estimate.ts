import { z } from "zod";
import { lineAmount } from "./money";
import {
  MATERIALS,
  MATERIAL_UNIT,
  QUALITIES,
  type Material,
  type RateCard,
  type Unit,
} from "./rates";

export const AREA_MIN = 100;
export const AREA_MAX = 10_000;
export const FLOORS_MAX = 4;

export const estimateInputSchema = z.object({
  /** Built-up area of one floor, in sq.ft */
  areaPerFloor: z.number().int().min(AREA_MIN).max(AREA_MAX),
  /** 1 = ground floor only */
  floors: z.number().int().min(1).max(FLOORS_MAX),
  quality: z.enum(QUALITIES),
});
export type EstimateInput = z.infer<typeof estimateInputSchema>;

export type MaterialLine = {
  material: Material;
  unit: Unit;
  quantity: number;
  ratePaise: number;
  amountPaise: number;
};

export type EstimateResult = {
  totalArea: number;
  costPaise: number;
  costLowPaise: number;
  costHighPaise: number;
  materials: MaterialLine[];
  materialsPaise: number;
};

/** Whole units, rounded up. The inner rounding stops float noise adding an extra bag. */
function wholeUnits(value: number): number {
  return Math.ceil(Math.round(value * 1000) / 1000);
}

export function calculateEstimate(input: EstimateInput, rates: RateCard): EstimateResult {
  const totalArea = input.areaPerFloor * input.floors;
  const costPaise = totalArea * rates.costPerSqft[input.quality];
  const spread = Math.round((costPaise * rates.rangePercent) / 100);

  const materials = MATERIALS.map((material): MaterialLine => {
    const { perSqft, ratePaise } = rates.materials[material];
    const quantity = wholeUnits(totalArea * perSqft);
    return {
      material,
      unit: MATERIAL_UNIT[material],
      quantity,
      ratePaise,
      amountPaise: lineAmount(quantity * 1000, ratePaise),
    };
  });

  return {
    totalArea,
    costPaise,
    costLowPaise: costPaise - spread,
    costHighPaise: costPaise + spread,
    materials,
    materialsPaise: materials.reduce((sum, line) => sum + line.amountPaise, 0),
  };
}
