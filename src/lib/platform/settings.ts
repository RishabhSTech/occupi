/**
 * Keys a platform admin types into /platform so nobody has to edit Vercel: the AI key that reads booking
 * emails and the keys for file storage. Stored encrypted; a value is never sent back to the browser.
 * A value set in the environment still works when nothing is saved here.
 */
import "server-only";
import { adminDb } from "@/lib/db/client";
import { decryptForOrg, encryptForOrg } from "@/lib/secrets/crypto";
import { assertPlatformAdmin } from "./guard";

const SCOPE = "platform";

export const SETTING_KEYS = ["anthropic_api_key", "storage_endpoint", "storage_region", "storage_bucket", "storage_access_key", "storage_secret_key"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

const ENV: Record<SettingKey, string> = {
  anthropic_api_key: "ANTHROPIC_API_KEY",
  storage_endpoint: "S3_ENDPOINT",
  storage_region: "S3_REGION",
  storage_bucket: "S3_BUCKET",
  storage_access_key: "S3_ACCESS_KEY",
  storage_secret_key: "S3_SECRET_KEY",
};

/** Every setting that has a value, from the panel or the environment. */
export async function readSettings(): Promise<Partial<Record<SettingKey, string>>> {
  const out: Partial<Record<SettingKey, string>> = {};
  for (const key of SETTING_KEYS) {
    const value = process.env[ENV[key]]?.trim();
    if (value) out[key] = value;
  }
  try {
    for (const row of await adminDb.platformSetting.findMany()) {
      if ((SETTING_KEYS as readonly string[]).includes(row.key)) out[row.key as SettingKey] = decryptForOrg(SCOPE, row.value);
    }
  } catch (error) {
    // Before the migration, or without the owner connection: the environment is all there is.
    console.warn("[settings] could not read saved settings", error instanceof Error ? error.message.split("\n")[0] : "unknown error");
  }
  return out;
}

export async function anthropicKey(): Promise<string | null> {
  return (await readSettings()).anthropic_api_key ?? null;
}

const LIMIT = 500;

/** Saves the values given; an empty string removes the saved one. */
export async function saveSettings(adminEmail: string, values: Partial<Record<SettingKey, string>>): Promise<void> {
  assertPlatformAdmin(adminEmail);
  for (const key of SETTING_KEYS) {
    const raw = values[key];
    if (raw === undefined) continue;
    const value = raw.trim();
    if (!value) {
      await adminDb.platformSetting.deleteMany({ where: { key } });
      continue;
    }
    if (value.length > LIMIT || /\s/.test(value)) throw new Error("That value has spaces or is too long. Copy it again.");
    if (key === "anthropic_api_key" && !value.startsWith("sk-ant-")) throw new Error("An Anthropic key starts with sk-ant-.");
    if (key === "storage_endpoint" && !/^https:\/\/[^/]+/.test(value)) throw new Error("The storage address must start with https://.");
    const data = { value: encryptForOrg(SCOPE, value), updatedBy: adminEmail };
    await adminDb.platformSetting.upsert({ where: { key }, create: { key, ...data }, update: data });
  }
}
