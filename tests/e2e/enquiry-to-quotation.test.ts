import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { afterAll, beforeAll, expect, it } from "vitest";

const BASE = process.env.E2E_URL!;
const OUT = "test-results";
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, baseURL: BASE };

let browser: Browser;
let owner: BrowserContext;
let page: Page;
let quotationUrl: string;
const problems: string[] = [];

/** Saves a picture for checking by eye, and fails if the page scrolls sideways. */
async function shot(name: string) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow, `${name} is wider than the phone screen`).toBeLessThanOrEqual(0);
}

function watch(target: Page) {
  target.on("pageerror", (error) => problems.push(String(error)));
  target.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("404")) problems.push(message.text());
  });
}

async function signUp(context: BrowserContext, key: string) {
  const p = await context.newPage();
  watch(p);
  await p.goto("/signup");
  await p.locator("[name=name]").fill(`Owner ${key}`);
  await p.locator("[name=email]").fill(`${key}@example.test`);
  await p.locator("[name=password]").fill("test-only-password");
  await p.locator("form button.btn-main").click();
  await p.waitForURL("**/setup");
  if (key === "a") await p.screenshot({ path: `${OUT}/11-setup.png`, fullPage: true });
  await p.locator("[name=name]").fill(`முருகன் பில்டர்ஸ் ${key}`);
  await p.locator("[name=phone]").fill("98765 43210");
  await p.locator("form button.btn-main").click();
  await p.waitForURL("**/app");
  return p;
}

beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  browser = await chromium.launch();
  owner = await browser.newContext(phone);
});
afterAll(() => browser?.close());

it("shows a working estimate before login, in both languages", async () => {
  page = await owner.newPage();
  watch(page);
  await page.goto("/");
  expect(await page.getByTestId("cost").textContent()).toBe("₹22.1 – 25.9 லட்சம்");
  await shot("1-landing-ta");

  // Dragging the tape changes the number, and typing moves the tape.
  await page.getByTestId("tape").evaluate((el) => (el.scrollLeft = 380));
  await expect.poll(() => page.locator("input[inputmode=numeric]").inputValue()).toBe("2000");
  await page.locator("input[inputmode=numeric]").fill("1234");
  await expect.poll(() => page.getByTestId("tape").evaluate((el) => el.scrollLeft)).toBeCloseTo(227, -1);
  expect(await page.locator("input[inputmode=numeric]").inputValue()).toBe("1234");

  await page.getByRole("button", { name: "English" }).click();
  await page.getByText("Main materials").waitFor();
  await shot("2-landing-en");
  await page.getByRole("button", { name: "தமிழ்" }).click();
  await page.getByText("முக்கிய பொருட்கள்").waitFor();
  await page.close();
});

it("goes from sign-up to a saved quotation for 1000 sq.ft, ground floor", async () => {
  page = await signUp(owner, "a");
  expect(await page.getByTestId("cost").textContent()).toBe("₹22.1 – 25.9 லட்சம்");
  await shot("3-app");
  await page.getByRole("button", { name: "Quotation தயார் செய்" }).click();
  await page.waitForURL("**/quotations/new?estimate=*");

  // A rejected form keeps what was typed.
  const [name, phoneBox, address] = await page.locator("section").first().locator("input").all();
  await name.fill("செல்வி <b>&");
  await phoneBox.fill("123");
  await address.fill("12, காந்தி தெரு, மதுரை");
  await page.getByRole("button", { name: "Quotation-ஐ சேமி" }).click();
  await page.getByRole("alert").filter({ hasText: "98765 43210" }).waitFor();
  expect(await name.inputValue()).toBe("செல்வி <b>&");
  await phoneBox.fill("91234 56789");

  await page.getByRole("button", { name: "மேலும் சேர்" }).click();
  const second = page.locator("li").nth(1);
  await second.locator("textarea").fill("Compound சுவர்");
  await second.locator("input").first().fill("60.5");
  await second.locator("select").selectOption("rft");
  await second.locator("input").nth(1).fill("1,850");
  expect(await page.getByTestId("total").textContent()).toBe("₹25,11,925"); // 24,00,000 + 1,11,925
  await shot("4-form");
  await page.getByRole("button", { name: "Quotation-ஐ சேமி" }).click();
  await page.waitForURL(/quotations\/[0-9a-f-]{36}$/);
  quotationUrl = page.url();
  expect(await page.getByTestId("total").textContent()).toBe("₹25,11,925");
  await shot("5-quotation");
});

it("makes a PDF", async () => {
  const response = await owner.request.get(`${quotationUrl}/pdf`);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  const body = await response.body();
  expect(body.subarray(0, 5).toString()).toBe("%PDF-");
  writeFileSync(`${OUT}/quotation-ta.pdf`, body);
});

it("sends a WhatsApp message whose link opens without login", async () => {
  let target = "";
  await owner.route(/wa\.me/, (route) => {
    target = route.request().url();
    return route.fulfill({ body: "whatsapp" });
  });
  await page.getByRole("button", { name: "WhatsApp-ல் link அனுப்பு" }).click();
  await expect.poll(() => target).toContain("https://wa.me/919123456789?text=");
  const text = new URL(target).searchParams.get("text")!;
  expect(text).toContain("மொத்தம்: ₹25,11,925");
  const link = text.match(/http\S+\/s\/\S+/)![0];

  const stranger = await browser.newContext();
  const shared = await stranger.request.get(link);
  expect([shared.status(), shared.headers()["content-type"]]).toEqual([200, "application/pdf"]);
  expect((await stranger.request.get(`${BASE}/s/wrong`)).status()).toBe(404);
  await stranger.close();
});

it("keeps other businesses and strangers out, PDF included", async () => {
  const other = await browser.newContext(phone);
  const otherPage = await signUp(other, "b");
  expect((await other.request.get(`${quotationUrl}/pdf`)).status()).toBe(404);
  for (const path of ["", "/edit"]) {
    expect((await otherPage.goto(quotationUrl + path))?.status()).toBe(404);
    expect(await otherPage.content()).not.toContain("25,11,925");
  }
  await other.close();

  const stranger = await browser.newContext();
  const strangerPage = await stranger.newPage();
  for (const path of ["", "/edit", "/pdf"]) {
    await strangerPage.goto(quotationUrl + path);
    expect(new URL(strangerPage.url()).pathname).toBe("/login");
  }
  await stranger.close();
});

it("leaves saved quotations alone when rates change", async () => {
  await page.goto("/app/settings");
  await shot("6-settings");
  await page.locator("[name=standard]").fill("3000");
  await page.locator("section").first().locator("button").click();
  await page.locator("[role=status]").waitFor();
  await page.goto("/app");
  expect(await page.getByTestId("cost").textContent()).toBe("₹27.6 – 32.4 லட்சம்");
  await page.goto(quotationUrl);
  expect(await page.getByTestId("total").textContent()).toBe("₹25,11,925");
});

it("adds a logo, refuses a disguised file, and makes an English quotation", async () => {
  await page.goto("/app/settings");
  const file = page.locator("[name=logo]");
  await file.setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("<svg onload=alert(1)>") });
  const save = page.locator("section").nth(1).locator("button");
  await save.click();
  await page.getByRole("alert").filter({ hasText: "PNG" }).waitFor();
  const logo = await page.locator("nav").screenshot();
  await file.setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await page.locator("[name=address]").fill("5, Main Road\nMadurai");
  await page.locator("[name=gstin]").fill("33abcde1234f1z5");
  await save.click();
  await page.locator("section").nth(1).locator("img").waitFor();

  await page.goto(`${quotationUrl}/edit`);
  await page.locator("section").nth(1).locator("select").selectOption("en");
  await page.locator("section").nth(1).locator("input").fill("House construction");
  await page.locator("dl input").fill("18");
  await page.getByRole("button", { name: "Quotation-ஐ சேமி" }).click();
  await page.waitForURL(quotationUrl);
  await expect.poll(() => page.getByTestId("total").textContent()).toBe("₹29,64,071.50"); // + 18%
  writeFileSync(`${OUT}/quotation-en.pdf`, await (await owner.request.get(`${quotationUrl}/pdf`)).body());
});

it("lists clients and clears the add form after saving", async () => {
  await page.goto("/app/clients");
  const form = page.locator("section form");
  await form.locator("[name=name]").fill("Kumar");
  await form.locator("button").click();
  await page.locator("summary", { hasText: "Kumar" }).waitFor();
  await expect.poll(() => form.locator("[name=name]").inputValue()).toBe("");
  await shot("7-clients");
  await page.goto("/app/quotations");
  await shot("8-quotations");
});

it("shows a message and keeps typed values when the connection drops", async () => {
  await page.goto("/app/settings");
  await page.locator("[name=premium]").fill("3333");
  await owner.setOffline(true);
  await page.locator("section").first().locator("button").click();
  await page.locator("section").first().getByRole("alert").waitFor();
  expect(await page.locator("[name=premium]").inputValue()).toBe("3333");
  await page.locator("[name=address]").fill("Typed offline");
  await page.locator("section").nth(1).locator("button").click();
  await page.locator("section").nth(1).getByRole("alert").waitFor();
  expect(await page.locator("[name=address]").inputValue()).toBe("Typed offline");
  await owner.setOffline(false);

  await page.goto("/app");
  await owner.setOffline(true);
  await page.getByRole("button", { name: "Quotation தயார் செய்" }).click();
  await page.getByRole("alert").filter({ hasText: "Internet" }).waitFor();
  await owner.setOffline(false);
  // The browser itself logs the failed requests. That is expected here.
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes("ERR_INTERNET_DISCONNECTED")));
});

it("refuses a large photo as a logo without losing the form", async () => {
  await page.goto("/app/settings");
  await page.locator("[name=address]").fill("Still here");
  const photo = Buffer.alloc(2 * 1024 * 1024);
  photo.set([0xff, 0xd8, 0xff]);
  await page.locator("[name=logo]").setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.locator("section").nth(1).locator("button").click();
  await page.getByRole("alert").filter({ hasText: "200 KB" }).waitFor();
  expect(await page.locator("[name=address]").inputValue()).toBe("Still here");
});

it("shares the PDF on a second tap when the first one took too long", async () => {
  await page.goto(quotationUrl);
  await page.evaluate(() => {
    const shared: string[] = [];
    Object.assign(window, { shared });
    let calls = 0;
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      if (++calls === 1) throw new DOMException("too late", "NotAllowedError");
      shared.push(`${data!.files![0].name} ${data!.files![0].type}`);
    };
  });
  let downloads = 0;
  page.on("request", (request) => request.url().endsWith("/pdf") && downloads++);
  await page.getByRole("button", { name: "PDF file-ஐ பகிர்" }).click();
  await page.getByRole("button", { name: "PDF தயார். பகிர தட்டுங்க" }).click();
  await page.getByRole("button", { name: "PDF file-ஐ பகிர்" }).waitFor();
  expect(await page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual([
    "quotation-1.pdf application/pdf",
  ]);
  expect(downloads).toBe(1);
});

it("prints a 40-item quotation over several pages", async () => {
  await page.goto("/app/quotations/new");
  await page.locator("section").first().locator("select").selectOption({ label: "Kumar" });
  await page.locator("section").nth(1).locator("input").fill("முழு வீடு வேலை");
  const add = page.getByRole("button", { name: "மேலும் சேர்" });
  for (let i = 0; i < 40; i++) {
    if (i > 0) await add.click();
    const item = page.locator("li").nth(i);
    await item.locator("textarea").fill(`${i + 1}. சுவர் பூச்சு வேலை, சிமெண்ட் மற்றும் மணல் கலவையுடன், உள் மற்றும் வெளிப் பக்கம்`);
    await item.locator("input").first().fill("10");
    await item.locator("input").nth(1).fill("100");
  }
  await page.getByRole("button", { name: "Quotation-ஐ சேமி" }).click();
  await page.waitForURL(/quotations\/[0-9a-f-]{36}$/);
  expect(await page.getByTestId("total").textContent()).toBe("₹40,000");
  writeFileSync(`${OUT}/quotation-long.pdf`, await (await owner.request.get(`${page.url()}/pdf`)).body());
});

it("fits every screen, on a phone in English and on a desktop", async () => {
  const screens = { app: "/app", settings: "/app/settings", clients: "/app/clients", list: "/app/quotations", view: quotationUrl, edit: `${quotationUrl}/edit` };
  await page.goto("/app");
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("button", { name: "தமிழ்" }).waitFor();
  for (const [name, url] of Object.entries(screens)) {
    await page.goto(url);
    await shot(`en-${name}`);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [name, url] of Object.entries(screens)) {
    await page.goto(url);
    await shot(`desktop-${name}`);
  }
  await page.setViewportSize(phone.viewport);
  await page.getByRole("button", { name: "தமிழ்" }).click();
  await page.getByRole("button", { name: "English" }).waitFor();
});

it("logs out", async () => {
  await page.goto("/app/settings");
  await page.getByRole("button", { name: "Logout" }).click();
  await page.waitForURL("**/login");
  await page.goto("/app");
  expect(new URL(page.url()).pathname).toBe("/login");
  await shot("9-login");
  await page.goto("/signup");
  await shot("10-signup");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await shot("desktop-landing");
});

it("logged no browser errors along the way", () => {
  expect(problems).toEqual([]);
});
