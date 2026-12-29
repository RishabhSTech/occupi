import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db/client";

const MIN_LENGTH = 8;
const MAX_LENGTH = 200;
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60_000;
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 64, COST, (error, key) => (error ? reject(error) : resolve(key))));

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await derive(password, salt)).toString("base64")}`;
}

async function matches(password: string, stored: string): Promise<boolean> {
  const [, salt, key] = stored.split("$");
  const expected = Buffer.from(key, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Verified against when there is no account, so the answer takes as long either way. */
const DECOY = `scrypt$${Buffer.alloc(16).toString("base64")}$${Buffer.alloc(64).toString("base64")}`;

export async function hasPassword(userId: string): Promise<boolean> {
  return (await db.passwordCredential.count({ where: { userId } })) > 0;
}

/** The caller must already have proved who the user is. */
export async function setPassword(userId: string, password: string): Promise<void> {
  if (password.length < MIN_LENGTH) throw new Error(`Use at least ${MIN_LENGTH} characters.`);
  if (password.length > MAX_LENGTH) throw new Error(`Use at most ${MAX_LENGTH} characters.`);
  const data = { hash: await hashPassword(password), failedAttempts: 0, lockedUntil: null };
  await db.passwordCredential.upsert({ where: { userId }, create: { userId, ...data }, update: data });
}

/** Checks the password of a known user, counting the try. Locks after too many wrong ones. */
export async function checkPassword(userId: string, password: string, now: Date = new Date()): Promise<boolean> {
  await db.passwordCredential.updateMany({ where: { userId, lockedUntil: { lte: now } }, data: { failedAttempts: 0, lockedUntil: null } });
  // Counted before checking, so parallel guesses cannot share one attempt.
  const counted = await db.passwordCredential.updateMany({
    where: { userId, failedAttempts: { lt: MAX_ATTEMPTS } },
    data: { failedAttempts: { increment: 1 } },
  });
  const credential = await db.passwordCredential.findUnique({ where: { userId } });
  const right = await matches(password.slice(0, MAX_LENGTH + 1), credential?.hash ?? DECOY);
  if (counted.count === 1 && right) {
    await db.passwordCredential.update({ where: { userId }, data: { failedAttempts: 0 } });
    return true;
  }
  await db.passwordCredential.updateMany({
    where: { userId, failedAttempts: { gte: MAX_ATTEMPTS }, lockedUntil: null },
    data: { lockedUntil: new Date(now.getTime() + LOCK_MS) },
  });
  return false;
}

/** A failure never says whether the email, the password or a lock was the reason. */
export async function signInWithPassword(email: string, password: string, now: Date = new Date()): Promise<{ ok: true; userId: string } | { ok: false }> {
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() }, select: { id: true } });
  if (!user) {
    await matches(password.slice(0, MAX_LENGTH + 1), DECOY);
    return { ok: false };
  }
  return (await checkPassword(user.id, password, now)) ? { ok: true, userId: user.id } : { ok: false };
}
