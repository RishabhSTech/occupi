import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// adminDb bypasses row-level security. Only these files may touch it.
const ALLOWED = ["src/lib/db/client.ts", "src/lib/jobs/due.ts"];
const ALLOWED_DIRS = ["src/lib/platform/"]; // platform admin: audit-logged cross-organization work

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe("adminDb usage guard", () => {
  it("is imported only by the database client, the due-work scan, tests and test helpers", () => {
    const root = process.cwd();
    const offenders = walk(join(root, "src"))
      .map((f) => relative(root, f).replaceAll("\\", "/"))
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => !/\.test\.(ts|tsx)$/.test(f) && !f.startsWith("src/lib/testing/") && !ALLOWED.includes(f) && !ALLOWED_DIRS.some((d) => f.startsWith(d)))
      .filter((f) => /\badminDb\b/.test(readFileSync(join(root, f), "utf8")));
    expect(offenders).toEqual([]);
  });
});
