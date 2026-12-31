import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Db } from "@/db/types";
import { SAMPLE_RATES } from "@/lib/rates";
import type { QuotationInput } from "@/lib/validation";
import * as data from "@/server/data";

let db: Db;
let orgA: string;
let orgB: string;

const quote = (over: Partial<QuotationInput> = {}): QuotationInput => ({
  clientId: null,
  newClient: { name: "Client", phone: "9876543210", address: "" },
  estimateId: null,
  language: "ta",
  subject: "Work",
  notes: "",
  gstPercent: 18,
  items: [{ description: "Plastering", unit: "sqft", quantityMilli: 100_500, ratePaise: 45_00 }],
  ...over,
});

beforeAll(async () => {
  const real = drizzle(new PGlite(), { schema });
  await migrate(real, { migrationsFolder: "drizzle" });
  db = real as unknown as Db;
  const org = async (key: string) => {
    await db.insert(schema.user).values({ id: key, name: key, email: `${key}@example.test` });
    return (await data.createOrganisation(db, key, { name: key, phone: "9876543210", language: "ta" })).id;
  };
  orgA = await org("a");
  orgB = await org("b");
});

describe("organisations are kept apart", () => {
  it("hides every kind of record from another organisation", async () => {
    const estimate = await data.createEstimate(db, orgA, {
      areaPerFloor: 1000,
      floors: 1,
      quality: "standard",
    });
    const q = await data.createQuotation(db, orgA, quote({ estimateId: estimate.id }));

    expect(await data.getQuotation(db, orgA, q.id)).not.toBeNull();
    expect(await data.getQuotation(db, orgB, q.id)).toBeNull();
    expect(await data.getClient(db, orgB, q.clientId)).toBeNull();
    expect(await data.getEstimate(db, orgB, estimate.id)).toBeNull();
    expect(await data.listQuotations(db, orgB)).toEqual([]);
    expect(await data.listClients(db, orgB)).toEqual([]);
  });

  it("refuses every write to another organisation's record", async () => {
    const q = await data.createQuotation(db, orgA, quote());
    const client = { name: "Changed", phone: "", address: "" };
    const attempts = [
      data.updateQuotation(db, orgB, q.id, quote({ subject: "Changed" })),
      data.setQuotationStatus(db, orgB, q.id, "accepted"),
      data.shareQuotation(db, orgB, q.id, "token-b", new Date(Date.now() + 1000)),
      data.updateClient(db, orgB, q.clientId, client),
      data.createQuotation(db, orgB, quote({ clientId: q.clientId, newClient: null })),
    ];
    for (const attempt of attempts) await expect(attempt).rejects.toThrow(data.NotFoundError);

    const after = await data.getQuotation(db, orgA, q.id);
    expect(after?.quotation).toMatchObject({ subject: "Work", status: "draft", shareToken: null });
    expect(after?.client.name).toBe("Client");
  });

  it("is also enforced by the database itself", async () => {
    const c = await data.createClient(db, orgA, { name: "A only", phone: "", address: "" });
    const row = {
      orgId: orgB,
      number: 999,
      clientId: c.id,
      language: "ta" as const,
      subject: "x",
      subtotalPaise: 0,
      gstPaise: 0,
      totalPaise: 0,
    };
    await expect(db.insert(schema.quotation).values(row)).rejects.toThrow();
    await db.insert(schema.quotation).values({ ...row, orgId: orgA }); // same row, right owner
  });
});

describe("quotations", () => {
  it("adds up items and GST", async () => {
    const q = await data.createQuotation(db, orgA, quote());
    // 100.5 x 45 = 4,522.50. 18% = 814.05
    expect(q).toMatchObject({ subtotalPaise: 4522_50, gstPaise: 814_05, totalPaise: 5336_55 });
  });

  it("does not change when rates change later", async () => {
    const estimate = await data.createEstimate(db, orgA, {
      areaPerFloor: 1000,
      floors: 1,
      quality: "standard",
    });
    const q = await data.createQuotation(db, orgA, quote({ estimateId: estimate.id }));
    const before = await data.getQuotation(db, orgA, q.id);

    await data.saveRateCard(db, orgA, {
      ...SAMPLE_RATES,
      costPerSqft: { basic: 1, standard: 1, premium: 1 },
    });
    expect((await data.getRateCard(db, orgA)).values.costPerSqft.standard).toBe(1);
    expect(await data.getQuotation(db, orgA, q.id)).toEqual(before);
    expect(before?.quotation.rates).toEqual(SAMPLE_RATES);
    expect((await data.getEstimate(db, orgA, estimate.id))?.result).toEqual(estimate.result);
  });

  it("gives each organisation its own unbroken numbering, even when saved together", async () => {
    const saved = await Promise.all([1, 2, 3].map(() => data.createQuotation(db, orgB, quote())));
    expect(saved.map((q) => q.number).sort()).toEqual([1, 2, 3]);
  });

  it("locks accepted quotations", async () => {
    const q = await data.createQuotation(db, orgA, quote());
    await data.setQuotationStatus(db, orgA, q.id, "accepted");
    await expect(data.updateQuotation(db, orgA, q.id, quote())).rejects.toThrow(data.LockedError);
  });

  it("shares by token until it expires", async () => {
    const q = await data.createQuotation(db, orgA, quote());
    const expires = new Date(Date.now() + 60_000);
    const token = await data.shareQuotation(db, orgA, q.id, "secret-token", expires);
    expect(await data.shareQuotation(db, orgA, q.id, "another", expires)).toBe(token);
    expect((await data.getSharedQuotation(db, token))?.quotation).toMatchObject({ id: q.id, status: "sent" });
    expect(await data.getSharedQuotation(db, "wrong")).toBeNull();
    expect(await data.getSharedQuotation(db, token, new Date(expires.getTime() + 1))).toBeNull();
  });
});
