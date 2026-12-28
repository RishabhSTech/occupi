import { afterEach, describe, expect, it } from "vitest";
import { decryptForOrg, encryptForOrg } from "./crypto";

describe("per-organization secrets", () => {
  const saved = process.env.ENCRYPTION_KEY;
  afterEach(() => {
    process.env.ENCRYPTION_KEY = saved;
  });

  it("round-trips", () => {
    const p = encryptForOrg("org-a", "hunter2 \u20b9");
    expect(decryptForOrg("org-a", p)).toBe("hunter2 \u20b9");
  });
  it("never contains the plaintext and differs on every call", () => {
    const a = encryptForOrg("org-a", "super-secret");
    const b = encryptForOrg("org-a", "super-secret");
    expect(a).not.toContain("super-secret");
    expect(a).not.toBe(b);
    expect(a.startsWith("v1:")).toBe(true);
  });
  it("cannot be decrypted as another organization", () => {
    const p = encryptForOrg("org-a", "x");
    expect(() => decryptForOrg("org-b", p)).toThrow("Could not decrypt");
  });
  it("rejects tampered or malformed payloads", () => {
    const p = encryptForOrg("org-a", "x");
    const parts = p.split(":");
    parts[3] = Buffer.from("tampered!!!").toString("base64");
    expect(() => decryptForOrg("org-a", parts.join(":"))).toThrow("Could not decrypt");
    expect(() => decryptForOrg("org-a", "garbage")).toThrow("Could not decrypt");
  });
  it("refuses to work without a key", () => {
    delete process.env.ENCRYPTION_KEY;
    expect(() => encryptForOrg("org-a", "x")).toThrow("ENCRYPTION_KEY");
  });
});
