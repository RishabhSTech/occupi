import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Public code must never reach guest, reservation, mailbox, feed or secret tables.
const ALLOWED = new Set(["organization", "property", "unit", "inventoryNight", "pricingRule", "dailyRate", "dynamicPricing", "propertyPhoto", "enquiry",
  // Published reviews are shown on the property page; the query filters on status and reads no guest record.
  "review"]);

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const f = join(dir, n);
    return statSync(f).isDirectory() ? walk(f) : [f];
  });
}

describe("public site data access", () => {
  it("only queries the tables public pages may read", () => {
    const files = [...walk(join(process.cwd(), "src/lib/site")), ...walk(join(process.cwd(), "src/app/site")), ...walk(join(process.cwd(), "src/app/api/public"))]
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    const used = new Set<string>();
    for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/\b(?:tx|db)\.([a-zA-Z]+)\.(?:find|create|update|upsert|delete|count|aggregate|group)/g)) used.add(m[1]);
    expect([...used].filter((t) => !ALLOWED.has(t))).toEqual([]);
    expect(used.size).toBeGreaterThan(0);
  });
});
