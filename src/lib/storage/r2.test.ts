import { afterEach, describe, expect, it, vi } from "vitest";
import { publicObjectUrl, objectKeyFromUrl, putObject, deleteObject, signRequest, storageConfigured } from "./r2";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function configure() {
  vi.stubEnv("R2_ACCOUNT_ID", "acct123");
  vi.stubEnv("R2_ACCESS_KEY_ID", "test-key-id");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", "test-secret");
  vi.stubEnv("R2_BUCKET", "occupi-photos");
  vi.stubEnv("R2_PUBLIC_URL", "https://photos.example.com/");
  vi.stubEnv("R2_ENDPOINT", "");
}

describe("request signing", () => {
  // AWS's published Signature Version 4 example for S3 (GET object with a Range header).
  it("matches the published S3 signature", () => {
    const headers = signRequest({
      method: "GET",
      url: new URL("https://examplebucket.s3.amazonaws.com/test.txt"),
      headers: { range: "bytes=0-9" },
      payloadHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      accessKeyId: "AKIAIOSFODNN7EXAMPLE",
      secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
      region: "us-east-1",
      now: new Date("2013-05-24T00:00:00Z"),
    });
    expect(headers.authorization).toBe(
      "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41",
    );
  });
});

describe("R2 storage", () => {
  it("is unconfigured until every setting is present", () => {
    configure();
    expect(storageConfigured()).toBe(true);
    vi.stubEnv("R2_BUCKET", "");
    expect(storageConfigured()).toBe(false);
  });
  it("puts and deletes objects in the bucket with a signed request", async () => {
    configure();
    const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    await putObject("org/prop/a.jpg", new Uint8Array([1, 2, 3]), "image/jpeg");
    await deleteObject("org/prop/a.jpg");
    const [put, del] = fetch.mock.calls;
    expect(String(put[0])).toBe("https://acct123.r2.cloudflarestorage.com/occupi-photos/org/prop/a.jpg");
    expect(put[1]?.method).toBe("PUT");
    const headers = put[1]?.headers as Record<string, string>;
    expect(headers["content-type"]).toBe("image/jpeg");
    expect(headers.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=test-key-id\/\d{8}\/auto\/s3\/aws4_request/);
    expect(del[1]?.method).toBe("DELETE");
  });
  it("throws when the bucket refuses the request", async () => {
    configure();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("denied", { status: 403 })));
    await expect(putObject("k.jpg", new Uint8Array([1]), "image/jpeg")).rejects.toThrow(/403/);
  });
  it("maps keys to public URLs and back, and ignores other links", () => {
    configure();
    expect(publicObjectUrl("o/p/a.jpg")).toBe("https://photos.example.com/o/p/a.jpg");
    expect(objectKeyFromUrl("https://photos.example.com/o/p/a.jpg")).toBe("o/p/a.jpg");
    expect(objectKeyFromUrl("https://elsewhere.example.com/o/p/a.jpg")).toBeNull();
  });
});
