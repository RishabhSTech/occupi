import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/auth/permissions";
import { adminDb, db } from "@/lib/db/client";
import { decryptForOrg } from "@/lib/secrets/crypto";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { connectMailbox, disconnectMailbox, getMailboxStatus } from "./connection";
import { limitsFor } from "@/lib/billing/plans";

let a: TestOrg;
let b: TestOrg;
const input = { email: "host@example.com", imapHost: "imap.example.com", imapPort: 993, imapSecure: true, password: "p@ss-SECRET-word" };
const good = { testLogin: async () => ({ ok: true as const }) };
const bad = { testLogin: async () => ({ ok: false as const, error: "Login rejected" }) };

beforeAll(async () => {
  a = await makeOrg(undefined, { plan: "FREE" });
  b = await makeOrg();
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("connectMailbox", () => {
  it("saves nothing when the login test fails", async () => {
    expect(await connectMailbox(a.actor("OWNER"), input, bad)).toEqual({ ok: false, error: "Login rejected" });
    expect(await adminDb.mailboxConnection.count({ where: { organizationId: a.organizationId } })).toBe(0);
  });

  it("stores the password encrypted and updates the same row on reconnect", async () => {
    expect(await connectMailbox(a.actor("OWNER"), input, good)).toEqual({ ok: true });
    const row = await adminDb.mailboxConnection.findUniqueOrThrow({ where: { organizationId: a.organizationId } });
    expect(row.passwordEncrypted).not.toContain("SECRET");
    expect(decryptForOrg(a.organizationId, row.passwordEncrypted)).toBe(input.password);
    expect(row.status).toBe("CONNECTED");
    await connectMailbox(a.actor("MANAGER"), { ...input, email: "other@example.com" }, good);
    const rows = await adminDb.mailboxConnection.findMany({ where: { organizationId: a.organizationId } });
    expect(rows).toHaveLength(1);
    expect(rows[0].email).toBe("other@example.com");
  });

  it("passes decrypted credentials to the login test", async () => {
    let seen: unknown;
    await connectMailbox(b.actor("OWNER"), input, { testLogin: async (c) => ((seen = c), { ok: true as const }) });
    expect(seen).toEqual({ host: "imap.example.com", port: 993, secure: true, user: "host@example.com", pass: input.password });
  });

  it("is for owners and managers only", async () => {
    await expect(connectMailbox(a.actor("STAFF"), input, good)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(disconnectMailbox(a.actor("STAFF"))).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("refuses private or local mail hosts and bad ports", async () => {
    for (const imapHost of ["127.0.0.1", "10.0.0.5", "localhost", "169.254.169.254", "[::1]"]) {
      await expect(connectMailbox(a.actor("OWNER"), { ...input, imapHost }, good)).rejects.toThrow();
    }
    await expect(connectMailbox(a.actor("OWNER"), { ...input, imapPort: 0 }, good)).rejects.toThrow();
    await expect(connectMailbox(a.actor("OWNER"), { ...input, email: "not-an-email" }, good)).rejects.toThrow();
  });
});

describe("getMailboxStatus / disconnectMailbox", () => {
  it("never exposes the password or its ciphertext", async () => {
    await connectMailbox(a.actor("OWNER"), input, good);
    const status = await getMailboxStatus(a.actor("STAFF"));
    expect(status).toMatchObject({ connected: true, email: "host@example.com", host: "imap.example.com", status: "CONNECTED", emailsThisMonth: 0, limit: limitsFor("PRO", null).aiEmailsPerMonth });
    const text = JSON.stringify(status);
    expect(text).not.toContain("SECRET");
    expect(text).not.toContain("v1:");
  });

  it("counts this month's parsed emails", async () => {
    await adminDb.aiUsage.create({ data: { organizationId: a.organizationId, period: new Date().toISOString().slice(0, 7), emailsParsed: 7 } });
    expect((await getMailboxStatus(a.actor("OWNER")))?.emailsThisMonth).toBe(7);
  });

  it("is invisible to another organization, and null when nothing is connected", async () => {
    const c = await makeOrg(undefined, { plan: "FREE" });
    expect(await getMailboxStatus(c.actor("OWNER"))).toBeNull();
    const other = await getMailboxStatus(b.actor("OWNER"));
    expect(other?.email).toBe("host@example.com");
  });

  it("disconnect blanks the password and marks it disconnected", async () => {
    await disconnectMailbox(a.actor("OWNER"));
    const row = await adminDb.mailboxConnection.findUniqueOrThrow({ where: { organizationId: a.organizationId } });
    expect(row).toMatchObject({ status: "DISCONNECTED", passwordEncrypted: "" });
    expect((await getMailboxStatus(a.actor("OWNER")))?.connected).toBe(false);
  });
});
