import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { capturingSender } from "@/lib/email/capture";
import { adminDb, db } from "@/lib/db/client";
import { requestOtp, verifyOtp } from "@/lib/auth/otp";

const run = randomUUID().slice(0, 8);
const emails: string[] = [];
function freshEmail(tag: string): string {
  const email = `${tag}-${run}@example.com`;
  emails.push(email);
  return email;
}

afterAll(async () => {
  await adminDb.otpCode.deleteMany({ where: { identifier: { in: emails } } });
  await adminDb.user.deleteMany({ where: { email: { in: emails } } });
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("email OTP", () => {
  it("verifies a requested code once, then rejects reuse", async () => {
    const email = freshEmail("once");
    const sender = capturingSender();
    expect(await requestOtp(email, new Date(), sender)).toEqual({ ok: true });

    const first = await verifyOtp(email, sender.lastCode());
    expect(first).toMatchObject({ ok: true, isNewUser: true });
    const reuse = await verifyOtp(email, sender.lastCode());
    expect(reuse).toEqual({ ok: false, reason: "INVALID" });

    // the same person signing in again is not a new user
    await requestOtp(email, new Date(), sender);
    expect(await verifyOtp(email, sender.lastCode())).toMatchObject({ ok: true, isNewUser: false });
  });

  it("rejects an expired code", async () => {
    const email = freshEmail("expired");
    const sender = capturingSender();
    const t0 = new Date();
    await requestOtp(email, t0, sender);
    const late = new Date(t0.getTime() + 11 * 60_000);
    expect(await verifyOtp(email, sender.lastCode(), late)).toEqual({ ok: false, reason: "EXPIRED" });
  });

  it("locks the code after five wrong attempts, even for the right code", async () => {
    const email = freshEmail("brute");
    const sender = capturingSender();
    await requestOtp(email, new Date(), sender);
    const right = sender.lastCode();
    const wrong = right === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) {
      expect(await verifyOtp(email, wrong)).toEqual({ ok: false, reason: "INVALID" });
    }
    expect(await verifyOtp(email, right)).toEqual({ ok: false, reason: "TOO_MANY_ATTEMPTS" });
  });

  it("rate-limits to five code requests per email per hour", async () => {
    const email = freshEmail("rate");
    const sender = capturingSender();
    const now = new Date();
    for (let i = 0; i < 5; i++) expect(await requestOtp(email, now, sender)).toEqual({ ok: true });
    expect(await requestOtp(email, now, sender)).toEqual({ ok: false, reason: "RATE_LIMITED" });
    expect(sender.sent).toHaveLength(5);

    const later = new Date(now.getTime() + 61 * 60_000);
    expect(await requestOtp(email, later, sender)).toEqual({ ok: true });
  });

  it("never stores the plaintext code", async () => {
    const email = freshEmail("hash");
    const sender = capturingSender();
    await requestOtp(email, new Date(), sender);
    const row = await db.otpCode.findFirstOrThrow({ where: { identifier: email } });
    expect(row.codeHash).not.toBe(sender.lastCode());
    expect(row.codeHash).not.toContain(sender.lastCode());
  });

  it("treats email case and surrounding spaces as the same identity", async () => {
    const lower = freshEmail("case");
    const sender = capturingSender();
    await requestOtp(`  ${lower.toUpperCase()} `, new Date(), sender);
    expect(sender.sent[0].to).toBe(lower);
    const result = await verifyOtp(lower, sender.lastCode());
    expect(result).toMatchObject({ ok: true });
  });

  it("rejects an invalid email address", async () => {
    expect(await requestOtp("not-an-email", new Date(), capturingSender())).toEqual({ ok: false, reason: "INVALID_EMAIL" });
  });

  it("rejects a malformed code without consuming attempts", async () => {
    const email = freshEmail("malformed");
    const sender = capturingSender();
    await requestOtp(email, new Date(), sender);
    expect(await verifyOtp(email, "12ab")).toEqual({ ok: false, reason: "INVALID" });
    expect(await verifyOtp(email, sender.lastCode())).toMatchObject({ ok: true });
  });
});
