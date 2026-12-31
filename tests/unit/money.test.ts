import { describe, expect, it } from "vitest";
import {
  formatRupees,
  largeRange,
  lineAmount,
  parseQuantityMilli,
  parseRupees,
  percentOf,
} from "@/lib/money";
import { toWhatsAppNumber, whatsAppUrl } from "@/lib/phone";

describe("money", () => {
  it("parses rupees into paise and rejects anything unclear", () => {
    expect(parseRupees("1,250.5")).toBe(125050);
    expect(parseRupees("₹ 420")).toBe(42000);
    for (const bad of ["", "-5", "1.234", "abc", "1e5", "."]) expect(parseRupees(bad)).toBeNull();
    expect(parseQuantityMilli("1.5")).toBe(1500);
  });

  it("multiplies without losing paise, even past 2^53", () => {
    expect(lineAmount(1500, 33_33)).toBe(50_00); // 1.5 x 33.33 = 49.995
    expect(lineAmount(999_999_000, 9_999_999_99)).toBe(999_998_999_000_001);
    expect(percentOf(100_05, 18)).toBe(18_01); // 18.009
  });

  it("formats in the Indian style", () => {
    expect(formatRupees(24_00_000_00)).toBe("₹24,00,000");
    expect(formatRupees(1050)).toBe("₹10.50");
    expect(largeRange(22_08_000_00, 25_92_000_00)).toEqual({ low: "22.1", high: "25.9", unit: "lakh" });
    expect(largeRange(95_00_000_00, 1_05_00_000_00)).toEqual({ low: "0.95", high: "1.05", unit: "crore" });
  });
});

describe("WhatsApp links", () => {
  it("adds the country code to Indian mobiles", () => {
    expect(toWhatsAppNumber("98765 43210")).toBe("919876543210");
    expect(toWhatsAppNumber("098765-43210")).toBe("919876543210");
    expect(toWhatsAppNumber("+91 98765 43210")).toBe("919876543210");
    expect(toWhatsAppNumber("12345")).toBeNull();
  });
  it("encodes the message", () => {
    expect(whatsAppUrl("a & b\nc", "9876543210")).toBe(
      "https://wa.me/919876543210?text=a%20%26%20b%0Ac",
    );
  });
});
