import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { financialYearOf, issueInvoice, listInvoices, renderInvoiceHtml, splitGst } from "./invoice";

let org: TestOrg;
beforeAll(async () => {
  org = await makeOrg();
  await adminDb.organization.update({ where: { id: org.organizationId }, data: { name: "<script>alert(1)</script> Stays", billingState: "Karnataka", gstin: "29ABCDE1234F1Z5" } });
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

const issue = (reference: string, base = 99_900, at = new Date("2027-01-15T06:00:00Z"), organizationId = org.organizationId) =>
  withTenant({ organizationId }, (tx) => issueInvoice(tx, organizationId, { paymentReference: reference, baseAmountPaise: base, issuedAt: at }));

describe("splitGst", () => {
  it("splits 18 percent into CGST and SGST in the same state", () => {
    expect(splitGst(100_000, "Maharashtra", "Maharashtra")).toEqual({ cgstPaise: 9_000, sgstPaise: 9_000, igstPaise: 0, totalPaise: 118_000 });
  });
  it("charges IGST in a different state and when the buyer state is unknown", () => {
    expect(splitGst(100_000, "Maharashtra", "Goa")).toEqual({ cgstPaise: 0, sgstPaise: 0, igstPaise: 18_000, totalPaise: 118_000 });
    expect(splitGst(100_000, "Maharashtra", "")).toMatchObject({ igstPaise: 18_000 });
  });
  it("matches states ignoring case and spaces, and always adds up to the total", () => {
    expect(splitGst(100_000, "maharashtra", " Maharashtra ")).toMatchObject({ igstPaise: 0 });
    for (const base of [1, 99, 99_901, 79_900, 123_457]) {
      for (const buyer of ["Goa", "Maharashtra"]) {
        const s = splitGst(base, "Maharashtra", buyer);
        expect(base + s.cgstPaise + s.sgstPaise + s.igstPaise).toBe(s.totalPaise);
        expect(s.cgstPaise + s.sgstPaise + s.igstPaise).toBe(Math.round(base * 0.18));
      }
    }
  });
});

describe("financialYearOf", () => {
  it("starts on 1 April India time", () => {
    expect(financialYearOf(new Date("2027-03-31T12:00:00Z"))).toBe("2026-27");
    expect(financialYearOf(new Date("2027-03-31T19:00:00Z"))).toBe("2027-28"); // 1 April 00:30 IST
    expect(financialYearOf(new Date("2026-12-28T00:00:00Z"))).toBe("2026-27");
  });
});

describe("issueInvoice", () => {
  it("issues a numbered invoice with the tax split and buyer details", async () => {
    const inv = await issue("UTR-1");
    expect(inv.number).toMatch(/^OCC\/2026-27\/\d{6}$/);
    const row = await adminDb.invoice.findUniqueOrThrow({ where: { id: inv.id } });
    expect(row).toMatchObject({ baseAmountPaise: 99_900, totalPaise: 99_900 + Math.round(99_900 * 0.18), buyerGstin: "29ABCDE1234F1Z5", buyerState: "Karnataka", paymentReference: "UTR-1" });
  });
  it("returns the existing invoice for the same payment reference", async () => {
    const first = await issue("UTR-2");
    const again = await issue("UTR-2", 50_000);
    expect(again.id).toBe(first.id);
    expect(await adminDb.invoice.count({ where: { organizationId: org.organizationId, paymentReference: "UTR-2" } })).toBe(1);
  });
  it("issues 20 concurrent invoices with unique, gapless numbers", async () => {
    const o = await makeOrg(["OWNER"]);
    const made = await Promise.all(Array.from({ length: 20 }, (_, i) => issue(`C-${i}`, 10_000, new Date("2031-06-01T00:00:00Z"), o.organizationId)));
    const nums = made.map((m) => Number(m.number.split("/")[2])).sort((a, b) => a - b);
    expect(new Set(nums).size).toBe(20);
    expect(nums[19] - nums[0]).toBe(19);
  });
  it("restarts numbering in a new financial year", async () => {
    const o = await makeOrg(["OWNER"]);
    const year = 2100 + Math.floor(Math.random() * 7000); // the counter is platform-wide and survives test runs, so use a financial year nobody has used
    const inv = await issue("FY-1", 10_000, new Date(Date.UTC(year, 3, 2)), o.organizationId);
    expect(inv.number).toBe(`OCC/${year}-${String((year + 1) % 100).padStart(2, "0")}/000001`);
  });
});

describe("listInvoices and rendering", () => {
  it("lists only the organization's own invoices", async () => {
    const other = await makeOrg(["OWNER"]);
    await issue("OTHER-1", 10_000, new Date(), other.organizationId);
    const mine = await listInvoices(org.actor("OWNER"));
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((i) => i.number.startsWith("OCC/"))).toBe(true);
    expect((await listInvoices(other.actor("OWNER"))).map((i) => i.paymentReference)).toEqual(["OTHER-1"]);
  });
  it("renders escaped HTML with supplier GSTIN, number and tax lines", async () => {
    const inv = await issue("UTR-3");
    const html = await withTenant({ organizationId: org.organizationId }, async (tx) =>
      renderInvoiceHtml(await tx.invoice.findUniqueOrThrow({ where: { id: inv.id } }), { name: "Occupi Tech", gstin: "27AAAAA0000A1Z5", state: "Maharashtra", address: "Mumbai" }),
    );
    expect(html).toContain(inv.number);
    expect(html).toContain("27AAAAA0000A1Z5");
    expect(html).toContain("IGST");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
