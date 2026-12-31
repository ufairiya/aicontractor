import { getDictionary } from "@/i18n";
import { formatNumber, formatRupees } from "@/lib/money";
import type { FullQuotation } from "@/server/data";

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escape = (value: string) => value.replace(/[&<>"']/g, (char) => ENTITIES[char]);
const lines = (value: string) => escape(value).replace(/\r?\n/g, "<br>");

/** Builds the printed quotation. All text from users goes through escape(). */
export function quotationHtml({ quotation, client, org, items }: FullQuotation, fontCss = "") {
  const dictionary = getDictionary(quotation.language);
  const t = dictionary.doc;
  const date = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(quotation.createdAt);
  const total = (label: string, paise: number, className = "") =>
    `<tr class="${className}"><td>${escape(label)}</td><td>${formatRupees(paise)}</td></tr>`;

  return `<!doctype html>
<html lang="${quotation.language}"><head><meta charset="utf-8">
<title>${escape(t.title)} ${quotation.number}</title>
<style>
${fontCss}
@page { size: A4; margin: 16mm 15mm 18mm; }
* { box-sizing: border-box; }
body { margin: 0; font: 10.5pt/1.5 "Noto Sans", "Noto Sans Tamil", sans-serif; color: #16262e; overflow-wrap: anywhere; }
header { display: flex; justify-content: space-between; gap: 10mm; padding-bottom: 5mm; border-bottom: 1.2mm solid #0b4f9e; }
.business { display: flex; gap: 5mm; }
.business img { max-width: 32mm; max-height: 20mm; object-fit: contain; }
.business b { font-size: 15pt; line-height: 1.3; }
.meta { text-align: right; white-space: nowrap; }
h1 { margin: 0 0 1mm; font-size: 13pt; line-height: 1.4; }
.parties { margin: 6mm 0; }
.parties p { margin: 0 0 3mm; }
.label { color: #51636b; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
.items th { text-align: left; background: #e6eaeb; font-weight: 700; }
.items th, .items td { padding: 2mm; border-bottom: .2mm solid #b3bfc3; vertical-align: top; }
.items .n { text-align: right; white-space: nowrap; }
.items .u { white-space: nowrap; }
.totals { width: 85mm; margin: 4mm 0 0 auto; break-inside: avoid; }
.totals td { padding: 1.2mm 2mm; }
.totals td:last-child { text-align: right; white-space: nowrap; }
.totals .grand td { font-size: 13pt; font-weight: 700; border-top: .5mm solid #16262e; }
.terms { margin-top: 8mm; }
.terms b { display: block; }
.signature { margin-top: 20mm; text-align: right; }
/* Never leave the signature alone on the last page. */
.closing { break-inside: avoid; }
</style></head><body>
<header>
  <div class="business">
    ${org.logo ? `<img src="${escape(org.logo)}" alt="">` : ""}
    <div><b>${escape(org.name)}</b><br>${lines(org.address)}${org.address ? "<br>" : ""}${escape(org.phone)}${
      org.gstin ? `<br>GSTIN ${escape(org.gstin)}` : ""
    }</div>
  </div>
  <div class="meta"><h1>${escape(t.title)}</h1>${escape(t.number)} ${quotation.number}<br>${escape(t.date)}: ${date}</div>
</header>
<section class="parties">
  <p><span class="label">${escape(t.to)}</span><br><b>${escape(client.name)}</b>${
    client.address ? `<br>${lines(client.address)}` : ""
  }${client.phone ? `<br>${escape(client.phone)}` : ""}</p>
  <p><span class="label">${escape(t.subject)}</span><br><b>${escape(quotation.subject)}</b></p>
</section>
<table class="items"><thead><tr>
  <th>${escape(t.item)}</th><th class="n">${escape(t.quantity)}</th><th>${escape(t.unit)}</th>
  <th class="n">${escape(t.rate)}</th><th class="n">${escape(t.amount)}</th>
</tr></thead><tbody>
${items
  .map(
    (item) => `<tr><td>${lines(item.description)}</td><td class="n">${formatNumber(Number(item.quantity))}</td>
  <td class="u">${escape(dictionary.units[item.unit])}</td><td class="n">${formatRupees(item.ratePaise)}</td>
  <td class="n">${formatRupees(item.amountPaise)}</td></tr>`,
  )
  .join("\n")}
</tbody></table>
<table class="totals"><tbody>
${
  quotation.gstPercent > 0
    ? total(t.subtotal, quotation.subtotalPaise) +
      total(`${t.gst} ${quotation.gstPercent}%`, quotation.gstPaise)
    : ""
}
${total(t.total, quotation.totalPaise, "grand")}
</tbody></table>
<div class="closing">
${quotation.notes ? `<section class="terms"><b>${escape(t.terms)}</b>${lines(quotation.notes)}</section>` : ""}
<div class="signature">${escape(t.signature)}<br>${escape(org.name)}</div>
</div>
</body></html>`;
}
