import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { pgPoolConfig } from "@/lib/db/config";

/** Builds a client for one connection string. `max` bounds that client's pool. */
export function createDbClient(connectionString: string, max?: number): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg(pgPoolConfig(connectionString, max)),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

function requireEnv(name: "DATABASE_URL" | "MIGRATE_DATABASE_URL"): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const globalForDb = globalThis as unknown as { occupiDb?: PrismaClient; occupiAdminDb?: PrismaClient };

/** Runtime client. Connects as occupi_app, so row-level security applies. Use through withTenant(). */
export const db: PrismaClient = (globalForDb.occupiDb ??= createDbClient(requireEnv("DATABASE_URL")));

/**
 * Owner client: bypasses row-level security. For tests' seed data and platform
 * tooling only. Never import it from request handlers. Created lazily so a
 * deployment without MIGRATE_DATABASE_URL never opens it.
 */
export const adminDb: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    globalForDb.occupiAdminDb ??= createDbClient(requireEnv("MIGRATE_DATABASE_URL"));
    return Reflect.get(globalForDb.occupiAdminDb, prop);
  },
});
