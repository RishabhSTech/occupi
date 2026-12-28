import { afterAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";

afterAll(async () => {
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("database clients", () => {
  it("db connects as the RLS-bound app role", async () => {
    const rows = await db.$queryRaw<{ u: string }[]>`select current_user as u`;
    expect(rows[0].u).toBe("occupi_app");
  });

  it("adminDb connects as the owner role", async () => {
    const rows = await adminDb.$queryRaw<{ u: string }[]>`select current_user as u`;
    expect(rows[0].u).toBe("occupi_owner");
  });
});
