import { LOGO_MAX_BYTES } from "@/lib/config";

/** Checks the real file bytes, not the claimed type. SVG is refused because it can carry scripts. */
export function logoToDataUrl(bytes: Uint8Array): string | null {
  if (bytes.length > LOGO_MAX_BYTES) return null;
  const startsWith = (...magic: number[]) => magic.every((byte, i) => bytes[i] === byte);
  const type = startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
    ? "image/png"
    : startsWith(0xff, 0xd8, 0xff)
      ? "image/jpeg"
      : null;
  return type && `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
}
