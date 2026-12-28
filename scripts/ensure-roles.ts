import "dotenv/config";
import { Client } from "pg";

/**
 * Creates (or updates the password of) the runtime role `occupi_app` as a
 * plain login role: no superuser, no BYPASSRLS. Runs before migrations because
 * migrations GRANT to it. Idempotent. Uses the owner connection.
 */
export async function ensureRoles(): Promise<void> {
  const ownerUrl = process.env.MIGRATE_DATABASE_URL;
  const appUrl = process.env.DATABASE_URL;
  if (!ownerUrl || !appUrl) throw new Error("MIGRATE_DATABASE_URL and DATABASE_URL must be set");

  const appUser = decodeURIComponent(new URL(appUrl).username);
  const appPassword = decodeURIComponent(new URL(appUrl).password);
  if (!appUser || !appPassword) throw new Error("DATABASE_URL must include a user and password");

  const client = new Client({ connectionString: ownerUrl, ssl: process.env.PGSSL_DISABLE === "true" ? false : { rejectUnauthorized: false } });
  await client.connect();
  try {
    const ddl = await client.query<{ sql: string }>(
      `select case when exists (select 1 from pg_roles where rolname = $1)
         then format('alter role %I with login nosuperuser nobypassrls nocreatedb nocreaterole password %L', $1::text, $2::text)
         else format('create role %I with login nosuperuser nobypassrls nocreatedb nocreaterole password %L', $1::text, $2::text)
       end as sql`,
      [appUser, appPassword],
    );
    await client.query(ddl.rows[0].sql);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && /ensure-roles\.[tj]s$/.test(process.argv[1])) {
  ensureRoles().then(
    () => console.log("roles ready"),
    (err) => {
      console.error(err);
      process.exit(1);
    },
  );
}
