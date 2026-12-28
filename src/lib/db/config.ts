import type { PoolConfig } from "pg";

/** Max connections one pool may hold; override with PG_POOL_MAX (useful during `next build`). */
function poolMax(): number {
  const raw = Number(process.env.PG_POOL_MAX);
  return Number.isFinite(raw) && raw > 0 ? raw : 10;
}

/**
 * Pool settings for one connection string. TLS is on unless PGSSL_DISABLE=true,
 * which exists only for a plain local/CI Postgres. Set PGSSLROOTCERT for full
 * certificate verification against a hosted database.
 */
export function pgPoolConfig(connectionString: string, max: number = poolMax()): PoolConfig {
  if (process.env.PGSSL_DISABLE === "true") return { connectionString, max, ssl: false };

  const caPath = process.env.PGSSLROOTCERT;
  if (caPath) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { readFileSync } = require("node:fs") as typeof import("node:fs");
    return { connectionString, max, ssl: { ca: readFileSync(caPath, "utf8") } };
  }
  return { connectionString, max, ssl: { rejectUnauthorized: false } };
}
