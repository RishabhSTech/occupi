import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Introspects the live schema as the owner role. Adding a tenant table without
// forced row-level security (or without updating EXPECTED) fails this suite.
const EXPECTED_TENANT_TABLES = [
  "ai_usage",
  "audit_log",
  "billing_event",
  "budget",
  "calendar_feed",
  "cleaning_task",
  "daily_rate",
  "dynamic_pricing",
  "enquiry",
  "export_token",
  "guest",
  "guest_invoice",
  "inventory_night",
  "invoice",
  "ledger_entry",
  "mailbox_connection",
  "maintenance_task",
  "membership",
  "message",
  "price_choice",
  "pricing_rule",
  "processed_email",
  "property",
  "property_photo",
  "recurring_expense",
  "reservation",
  "reservation_guest",
  "review",
  "stakeholder",
  "stakeholder_property",
  "stay_info",
  "subscription",
  "transaction_category",
  "unit",
];
const EXPECTED_RLS_TABLES = [...EXPECTED_TENANT_TABLES, "organization"].sort();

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

  it("includes organization_id in every foreign key between tenant tables", async () => {
    const res = await owner.query<{ tbl: string; ref: string; cols: string[] }>(
      `select t.relname as tbl, r.relname as ref, array_agg(a.attname) as cols
         from pg_constraint c
         join pg_class t on t.oid = c.conrelid
         join pg_class r on r.oid = c.confrelid
         join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
        where c.contype = 'f' and c.connamespace = 'public'::regnamespace
        group by c.oid, t.relname, r.relname`,
    );
    const offenders = res.rows.filter(
      (r) =>
        EXPECTED_TENANT_TABLES.includes(r.tbl) &&
        !["organization", "app_user"].includes(r.ref) &&
        !r.cols.includes("organization_id"),
    );
    expect(offenders).toEqual([]);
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
