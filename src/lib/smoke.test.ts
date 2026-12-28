import { Client } from "pg";
import { describe, expect, it } from "vitest";

describe("test database", () => {
  it("reaches the test database as a non-superuser role without BYPASSRLS", async () => {
    const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: false });
    await client.connect();
    try {
      const me = await client.query("select current_user as name");
      expect(me.rows[0].name).toBe("occupi_app");

      const flags = await client.query(
        "select rolsuper, rolbypassrls from pg_roles where rolname = current_user",
      );
      expect(flags.rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });
    } finally {
      await client.end();
    }
  });
});
