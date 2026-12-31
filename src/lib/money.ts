/** Money is held as integer paise. Quantities have at most 3 decimals. */

function parseScaled(input: string, decimals: number): number | null {
  const text = input.replace(/[,\s₹]/g, "");
  if (!new RegExp(`^\\d{1,9}(\\.\\d{1,${decimals}})?$`).test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return Number(whole + fraction.padEnd(decimals, "0"));
}

export const parseRupees = (input: string) => parseScaled(input, 2);
/** Returns thousandths: "1.5" -> 1500 */
export const parseQuantityMilli = (input: string) => parseScaled(input, 3);

/** quantity x rate, rounded half up to the paisa. BigInt because the product can pass 2^53. */
export function lineAmount(quantityMilli: number, ratePaise: number): number {
  return Number((BigInt(quantityMilli) * BigInt(ratePaise) + BigInt(500)) / BigInt(1000));
}

export function percentOf(paise: number, percent: number): number {
  return Number((BigInt(paise) * BigInt(percent) + BigInt(50)) / BigInt(100));
}

export function formatRupees(paise: number): string {
  const fractionDigits = paise % 100 === 0 ? 0 : 2;
  return (
    "₹" +
    new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(paise / 100)
  );
}

export function formatNumber(value: number, maximumFractionDigits = 3): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits }).format(value);
}

/** Paise as a plain string for an input box: 42000 -> "420" */
export function paiseToInput(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

export type LargeUnit = "none" | "lakh" | "crore";

/** Contractors quote in lakh and crore. Both ends of a range share the unit of the larger one. */
export function largeRange(lowPaise: number, highPaise: number) {
  const LAKH = 100_000_00;
  const unit: LargeUnit =
    highPaise >= 100 * LAKH ? "crore" : highPaise >= LAKH ? "lakh" : "none";
  const divisor = unit === "crore" ? 100 * LAKH : unit === "lakh" ? LAKH : 100;
  const digits = unit === "crore" ? 2 : unit === "lakh" ? 1 : 0;
  const show = (paise: number) => formatNumber(paise / divisor, digits);
  return { low: show(lowPaise), high: show(highPaise), unit };
}
