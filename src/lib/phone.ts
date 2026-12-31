/** Digits with country code, as wa.me expects. Ten digits are taken as an Indian mobile. */
export function toWhatsAppNumber(input: string): string | null {
  let digits = input.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length === 10) digits = "91" + digits;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}

export function whatsAppUrl(text: string, phone?: string | null): string {
  const number = phone ? toWhatsAppNumber(phone) : null;
  return `https://wa.me/${number ?? ""}?text=${encodeURIComponent(text)}`;
}
