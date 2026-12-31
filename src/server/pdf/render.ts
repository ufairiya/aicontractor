import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser } from "playwright";
import type { FullQuotation } from "@/server/data";
import { quotationHtml } from "./html";

/** Fonts are embedded in the page so the PDF looks the same on any server. */
const FONTS = [
  // ₹ is in latin-ext
  { family: "Noto Sans", file: "noto-sans/files/noto-sans-latin", range: "U+0000-00FF,U+2000-206F" },
  { family: "Noto Sans", file: "noto-sans/files/noto-sans-latin-ext", range: "U+0100-02BA,U+20A0-20C0" },
  { family: "Noto Sans Tamil", file: "noto-sans-tamil/files/noto-sans-tamil-tamil", range: "U+0B82-0BFA,U+200C-200D,U+25CC" },
];

async function loadFontCss() {
  const faces = FONTS.flatMap((font) =>
    [400, 700].map(async (weight) => {
      const file = path.join(process.cwd(), "node_modules/@fontsource", `${font.file}-${weight}-normal.woff2`);
      const base64 = (await readFile(file)).toString("base64");
      return `@font-face{font-family:"${font.family}";font-weight:${weight};unicode-range:${font.range};src:url(data:font/woff2;base64,${base64}) format("woff2")}`;
    }),
  );
  return (await Promise.all(faces)).join("\n");
}

// One browser is kept open and reused. It is started again if it has gone away.
const store = globalThis as unknown as { browser?: Promise<Browser>; fontCss?: Promise<string> };

async function launch() {
  if (!process.env.VERCEL) return chromium.launch();
  // Vercel has no browser installed. This package carries one and unpacks it to /tmp.
  const { default: bundled } = await import("@sparticuz/chromium");
  bundled.setGraphicsMode = false;
  return chromium.launch({
    executablePath: await bundled.executablePath(),
    // Only what a small server needs. The package's own list also turns off web security.
    args: ["--no-zygote", "--in-process-gpu", "--disable-webgl", "--font-render-hinting=none"],
  });
}

function getBrowser() {
  // Set before any await, so requests that arrive together share one launch.
  store.browser ??= launch().then(
    (browser) => {
      browser.once("disconnected", () => (store.browser = undefined));
      return browser;
    },
    (error) => {
      store.browser = undefined;
      throw error;
    },
  );
  return store.browser;
}

export async function renderQuotationPdf(data: FullQuotation): Promise<Buffer> {
  store.fontCss ??= loadFontCss();
  const [browser, fontCss] = await Promise.all([getBrowser(), store.fontCss]);
  // Scripts and network are off: the page is only our own escaped HTML.
  const context = await browser.newContext({ javaScriptEnabled: false, offline: true });
  try {
    const page = await context.newPage();
    await page.setContent(quotationHtml(data, fontCss), { waitUntil: "load", timeout: 15_000 });
    return await page.pdf({ preferCSSPageSize: true, printBackground: true });
  } finally {
    await context.close();
  }
}

export async function quotationPdfResponse(data: FullQuotation) {
  const pdf = await renderQuotationPdf(data);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="quotation-${data.quotation.number}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
