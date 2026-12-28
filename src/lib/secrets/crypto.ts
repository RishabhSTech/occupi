import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * AES-256-GCM for secrets we must be able to read back (mailbox passwords,
 * iCal import URLs). The key is derived per organization from ENCRYPTION_KEY,
 * so a ciphertext copied into another organization's row cannot be read.
 */

function keyFor(organizationId: string): Buffer {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) throw new Error("ENCRYPTION_KEY is not set");
  return Buffer.from(hkdfSync("sha256", secret, "occupi-secrets-v1", `org:${organizationId}`, 32));
}

export function encryptForOrg(organizationId: string, plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(organizationId), iv);
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), body.toString("base64")].join(":");
}

export function decryptForOrg(organizationId: string, payload: string): string {
  try {
    const [version, iv, tag, body] = payload.split(":");
    if (version !== "v1" || !iv || !tag || !body) throw new Error("malformed");
    const decipher = createDecipheriv("aes-256-gcm", keyFor(organizationId), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString("utf8");
  } catch (error) {
    if (error instanceof Error && error.message === "ENCRYPTION_KEY is not set") throw error;
    throw new Error("Could not decrypt");
  }
}
