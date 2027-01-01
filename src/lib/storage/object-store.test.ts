import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/platform/settings", () => ({ readSettings: async () => ({}) }));

const { presign, storeConfig } = await import("./object-store");

const config = { endpoint: "https://abc.storage.example.co/storage/v1/s3", region: "ap-south-1", bucket: "occupi-private", accessKey: "AKID", secretKey: "secret" };
const at = new Date("2027-01-02T00:00:00Z");

describe("object store signing", () => {
  it("signs a path-style URL under the endpoint's path without leaking the secret", () => {
    const url = new URL(presign(config, "PUT", "checkin/org/res/a b.jpg", at));
    expect(url.pathname).toBe("/storage/v1/s3/occupi-private/checkin/org/res/a%20b.jpg");
    expect(url.searchParams.get("X-Amz-Credential")).toBe("AKID/20270102/ap-south-1/s3/aws4_request");
    expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
    expect(url.toString()).not.toContain("secret");
  });

  it("gives a different signature for a different method or key", () => {
    const sig = (method: "GET" | "PUT", key: string) => new URL(presign(config, method, key, at)).searchParams.get("X-Amz-Signature");
    expect(sig("GET", "a")).not.toBe(sig("PUT", "a"));
    expect(sig("GET", "a")).not.toBe(sig("GET", "b"));
  });

  it("matches a signature worked out separately", () => {
    expect(new URL(presign(config, "GET", "checkin/x.jpg", at)).searchParams.get("X-Amz-Signature")).toBe(
      "2e6bc1080df5f6f0164403529dee13e7219e55eada5c43d87b09b05a745e4a52",
    );
  });

  it("is off until the address and both keys are set", async () => {
    expect(await storeConfig()).toBeNull();
  });
});
