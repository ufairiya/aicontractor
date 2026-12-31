import { describe, expect, it } from "vitest";
import { calculateEstimate } from "@/lib/estimate";
import { SAMPLE_RATES } from "@/lib/rates";

describe("quick estimate", () => {
  // Worked by hand: 1000 sq.ft, ground floor, standard quality, sample rates.
  it("matches the hand-worked 1000 sq.ft ground floor example", () => {
    const result = calculateEstimate(
      { areaPerFloor: 1000, floors: 1, quality: "standard" },
      SAMPLE_RATES,
    );
    // 1000 x 2,400 = 24,00,000. 8% of that is 1,92,000.
    expect(result.costPaise).toBe(24_00_000_00);
    expect(result.costLowPaise).toBe(22_08_000_00);
    expect(result.costHighPaise).toBe(25_92_000_00);
    const amounts = Object.fromEntries(
      result.materials.map((m) => [m.material, [m.quantity, m.amountPaise / 100]]),
    );
    expect(amounts).toEqual({
      cement: [400, 168_000], // 0.4 x 1000 bags at 420
      steel: [4000, 280_000], // 4 x 1000 kg at 70
      sand: [1800, 108_000], // 1.8 x 1000 cft at 60
      aggregate: [1350, 60_750], // 1.35 x 1000 cft at 45
      bricks: [8000, 80_000], // 8 x 1000 at 10
    });
    expect(result.materialsPaise).toBe(6_96_750_00);
  });

  it("multiplies by the number of floors", () => {
    const result = calculateEstimate(
      { areaPerFloor: 850, floors: 3, quality: "basic" },
      SAMPLE_RATES,
    );
    expect(result.totalArea).toBe(2550);
    expect(result.costPaise).toBe(51_00_000_00); // 2550 x 2,000
  });

  it("rounds part units up, without adding one for float noise", () => {
    const quantity = (area: number, perSqft: number) =>
      calculateEstimate(
        { areaPerFloor: area, floors: 1, quality: "basic" },
        {
          ...SAMPLE_RATES,
          materials: { ...SAMPLE_RATES.materials, cement: { perSqft, ratePaise: 100 } },
        },
      ).materials[0].quantity;
    expect(quantity(101, 0.4)).toBe(41); // 40.4 bags
    expect(110 * 1.1).toBeGreaterThan(121); // the float noise in question
    expect(quantity(110, 1.1)).toBe(121);
  });
});
