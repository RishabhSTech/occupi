/**
 * Private file storage over the S3 protocol (Supabase Storage, Cloudflare R2, AWS). Requests are signed
 * here (AWS Signature V4, query form) so no SDK is needed. Every request is made by the server: the
 * browser never gets a link to a private file.
 */
import "server-only";
import { createHash, createHmac } from "node:crypto";
import { readSettings } from "@/lib/platform/settings";

export type StoreConfig = { endpoint: string; region: string; bucket: string; accessKey: string; secretKey: string };

export async function storeConfig(): Promise<StoreConfig | null> {
  const s = await readSettings();
  if (!s.storage_endpoint || !s.storage_access_key || !s.storage_secret_key) return null;
  return {
    endpoint: s.storage_endpoint,
    region: s.storage_region ?? "us-east-1",
    bucket: s.storage_bucket ?? "occupi-private",
    accessKey: s.storage_access_key,
    secretKey: s.storage_secret_key,
  };
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const hmac = (key: Buffer | string, value: string) => createHmac("sha256", key).update(value).digest();
const encode = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** A signed URL for one object, path-style. Exported for its test. */
export function presign(config: StoreConfig, method: "GET" | "PUT" | "DELETE", key: string, now = new Date(), expires = 60): string {
  const base = new URL(config.endpoint);
  const path = `${base.pathname.replace(/\/$/, "")}/${[config.bucket, ...key.split("/")].map(encode).join("/")}`;
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const scope = `${stamp.slice(0, 8)}/${config.region}/s3/aws4_request`;
  const query = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${config.accessKey}/${scope}`],
    ["X-Amz-Date", stamp],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", "host"],
  ].map(([k, v]) => `${k}=${encode(v)}`).join("&");
  const canonical = [method, path, query, `host:${base.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, sha256(canonical)].join("\n");
  const signingKey = [stamp.slice(0, 8), config.region, "s3", "aws4_request"].reduce<Buffer | string>((k, part) => hmac(k, part), `AWS4${config.secretKey}`);
  return `${base.protocol}//${base.host}${path}?${query}&X-Amz-Signature=${hmac(signingKey, toSign).toString("hex")}`;
}

async function call(method: "GET" | "PUT" | "DELETE", key: string, init: RequestInit = {}): Promise<Response> {
  const config = await storeConfig();
  if (!config) throw new Error("File storage is not set up yet.");
  const response = await fetch(presign(config, method, key), { ...init, method, cache: "no-store" });
  if (!response.ok) {
    console.error(`[storage] ${method} failed with ${response.status}`);
    throw new Error("File storage did not accept the request. Please try again.");
  }
  return response;
}

export async function putObject(key: string, body: Uint8Array, contentType: string): Promise<void> {
  await call("PUT", key, { body: new Uint8Array(body), headers: { "Content-Type": contentType } });
}

export async function getObject(key: string): Promise<ArrayBuffer> {
  return (await call("GET", key)).arrayBuffer();
}

/** Best effort: a file that could not be removed must not stop what the person was doing. */
export async function deleteObjects(keys: (string | null | undefined)[]): Promise<void> {
  for (const key of keys) {
    if (!key) continue;
    try {
      await call("DELETE", key);
    } catch (error) {
      console.error("[storage] could not delete a file", error instanceof Error ? error.message : "unknown error");
    }
  }
}
