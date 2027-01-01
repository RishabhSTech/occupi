import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import type { EmailSender } from "@/lib/email/send";
import { loadStatement } from "@/lib/statement/load";
import { cleanupFixtures, makeOrg, seedProperty, type TestOrg } from "@/lib/testing/fixtures";
import { monthToEmail, sendMonthlyStatements } from "./statements";

const NOW = new Date("2027-02-01T00:30:00Z");
let a: TestOrg;
let b: TestOrg;
let emailA = "";
let emailB = "";

const inbox: { to: string; subject: string; text: string }[] = [];
const sender: EmailSender = { send: async (to, subject, text) => void inbox.push({ to, subject, text }) };
const ownerOf = async (org: TestOrg) => (await adminDb.user.findUniqueOrThrow({ where: { id: org.actor("OWNER").userId } })).email!;

async function stay(org: TestOrg, home: { propertyId: string; unitId: string }, code: string, total: number) {
  const guest = await adminDb.guest.create({ data: { organizationId: org.organizationId, name: "Asha Rao" } });
  await adminDb.reservation.create({
    data: {
      organizationId: org.organizationId, code, propertyId: home.propertyId, unitId: home.unitId, guestId: guest.id,
      checkIn: new Date("2027-01-10"), checkOut: new Date("2027-01-13"), adults: 2, nights: 3, status: "CONFIRMED", total, platformFee: 1000,
    },
  });
}

beforeAll(async () => {
  a = await makeOrg(["OWNER", "MANAGER"]);
  b = await makeOrg(["OWNER"]);
  emailA = await ownerOf(a);
  emailB = await ownerOf(b);
  await stay(a, await seedProperty(a.organizationId, "Statement Home A"), "ST-A", 9000);
  await stay(b, await seedProperty(b.organizationId, "Statement Home B"), "ST-B", 7000);
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("the month-end statement email", () => {
  it("goes out only in the first week, and never for a month before it started", () => {
    expect(monthToEmail(NOW)).toBe("2027-01");
    expect(monthToEmail(new Date("2027-02-08T09:00:00Z"))).toBeNull();
    expect(monthToEmail(new Date("2027-01-02T09:00:00Z"))).toBeNull();
  });

  it("emails each owner their own business's month, once", async () => {
    await sendMonthlyStatements({ now: NOW, sender, limit: 10_000 });
    const toA = inbox.filter((m) => m.to === emailA);
    expect(toA).toHaveLength(1);
    expect(toA[0].subject).toContain("January 2027");
    expect(toA[0].text).toContain("Money in: ₹9,000");
    expect(toA[0].text).toContain("Left over: ₹8,000");
    expect(toA[0].text).not.toContain("Statement Home B");

    await sendMonthlyStatements({ now: NOW, sender, limit: 10_000 });
    expect(inbox.filter((m) => m.to === emailA)).toHaveLength(1);
  });

  it("stays quiet for a business that switched it off", async () => {
    await adminDb.organization.update({ where: { id: b.organizationId }, data: { statementEmail: false, statementSentMonth: "" } });
    inbox.length = 0;
    await sendMonthlyStatements({ now: NOW, sender, limit: 10_000 });
    expect(inbox.filter((m) => m.to === emailB)).toHaveLength(0);
  });

  it("cannot read another business's home or owner", async () => {
    const other = await withTenant({ organizationId: b.organizationId }, (tx) =>
      tx.stakeholder.create({ data: { name: "Other owner", type: "OWNER" } }),
    );
    const read = (ownerId?: string) =>
      withTenant({ organizationId: a.organizationId }, (tx) => loadStatement(tx, { organizationId: a.organizationId, month: "2027-01", ownerId }));
    expect(await read(other.id)).toBeNull();
    expect((await read())?.homes.map((h) => h.name)).toEqual(["Statement Home A"]);
  });
});
