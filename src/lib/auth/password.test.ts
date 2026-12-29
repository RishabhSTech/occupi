import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { hasPassword, setPassword, signInWithPassword } from "./password";

const emails: string[] = [];
async function user() {
  const email = `pw-${randomUUID().slice(0, 8)}@example.com`;
  emails.push(email);
  return adminDb.user.create({ data: { email } });
}
afterAll(async () => {
  await adminDb.user.deleteMany({ where: { email: { in: emails } } });
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});
const good = "correct horse battery";

describe("passwords", () => {
  it("signs in with the password that was set, whatever the email's case", async () => {
    const u = await user();
    expect(await hasPassword(u.id)).toBe(false);
    await setPassword(u.id, good);
    expect(await hasPassword(u.id)).toBe(true);
    expect(await signInWithPassword(`  ${u.email!.toUpperCase()} `, good)).toEqual({ ok: true, userId: u.id });
  });
  it("stores a salted hash, never the password", async () => {
    const [a, b] = [await user(), await user()];
    await setPassword(a.id, good);
    await setPassword(b.id, good);
    const rows = await adminDb.passwordCredential.findMany({ where: { userId: { in: [a.id, b.id] } } });
    expect(rows[0].hash).not.toContain(good);
    expect(rows[0].hash).not.toBe(rows[1].hash);
  });
  it("answers a wrong password, an unknown email and an account without one the same way", async () => {
    const u = await user();
    const none = await user();
    await setPassword(u.id, good);
    for (const [email, password] of [[u.email!, "wrong password"], ["nobody@example.com", good], [none.email!, good], ["not an email", good]]) {
      expect(await signInWithPassword(email, password)).toEqual({ ok: false });
    }
  });
  it("refuses short and overlong passwords", async () => {
    const u = await user();
    await expect(setPassword(u.id, "1234567")).rejects.toThrow(/at least 8/);
    await expect(setPassword(u.id, "x".repeat(201))).rejects.toThrow(/at most 200/);
    expect(await hasPassword(u.id)).toBe(false);
  });
  it("locks for 15 minutes after 5 wrong tries, even against parallel guessing", async () => {
    const u = await user();
    await setPassword(u.id, good);
    const now = new Date();
    await Promise.all(Array.from({ length: 8 }, () => signInWithPassword(u.email!, "wrong password", now)));
    expect((await adminDb.passwordCredential.findUniqueOrThrow({ where: { userId: u.id } })).failedAttempts).toBe(5);
    expect(await signInWithPassword(u.email!, good, now)).toEqual({ ok: false });
    expect(await signInWithPassword(u.email!, good, new Date(now.getTime() + 16 * 60_000))).toEqual({ ok: true, userId: u.id });
  });
  it("forgets earlier wrong tries after a success, and a new password lifts a lock", async () => {
    const u = await user();
    await setPassword(u.id, good);
    for (let i = 0; i < 4; i++) await signInWithPassword(u.email!, "wrong password");
    expect((await signInWithPassword(u.email!, good)).ok).toBe(true);
    for (let i = 0; i < 5; i++) await signInWithPassword(u.email!, "wrong password");
    await setPassword(u.id, "another long password");
    expect((await signInWithPassword(u.email!, "another long password")).ok).toBe(true);
  });
});
