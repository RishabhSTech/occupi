import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Introspects the live schema as the owner role. Adding a tenant table without
// forced row-level security (or without updating EXPECTED) fails this suite.
const EXPECTED_TENANT_TABLES = ["membership", "property"];
const EXPECTED_RLS_TABLES = ["membership", "organization", "property"];

let owner: Client;

beforeAll(async () => {
  owner = new Client({ connectionString: process.env.MIGRATE_DATABASE_URL, ssl: false });
  await owner.connect();
});

afterAll(async () => {
  await owner.end();
});

async function tenantTables(): Promise<string[]> {
  const res = await owner.query<{ table_name: string }>(
    `select table_name from information_schema.columns
      where table_schema = 'public' and column_name = 'organization_id'
      order by table_name`,
  );
  return res.rows.map((r) => r.table_name);
}

describe("row-level security guard", () => {
  it("lists exactly the expected tenant tables", async () => {
    expect(await tenantTables()).toEqual(EXPECTED_TENANT_TABLES);
  });

  it("has RLS enabled, forced, and at least one policy on every tenant table", async () => {
    for (const table of EXPECTED_RLS_TABLES) {
      const flags = await owner.query(
        `select relrowsecurity, relforcerowsecurity from pg_class
          where relname = $1 and relnamespace = 'public'::regnamespace`,
        [table],
      );
      expect(flags.rows[0], `${table} flags`).toEqual({ relrowsecurity: true, relforcerowsecurity: true });

      const policies = await owner.query(
        "select count(*)::int as n from pg_policies where schemaname = 'public' and tablename = $1",
        [table],
      );
      expect(policies.rows[0].n, `${table} policies`).toBeGreaterThan(0);
    }
  });

  it("gives the app role no superuser or BYPASSRLS and no ownership of tenant tables", async () => {
    const role = await owner.query(
      "select rolsuper, rolbypassrls from pg_roles where rolname = 'occupi_app'",
    );
    expect(role.rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });

    const owned = await owner.query(
      `select tablename from pg_tables where schemaname = 'public' and tableowner = 'occupi_app'`,
    );
    expect(owned.rows).toEqual([]);
  });
});
