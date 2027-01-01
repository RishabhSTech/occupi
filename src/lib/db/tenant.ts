import type { Prisma, PrismaClient } from "@prisma/client";
import { db } from "@/lib/db/client";

/** Who a database transaction is acting for. Both fields empty means "nobody": RLS then matches no rows. */
export type TenantContext = { organizationId?: string; userId?: string };

/**
 * Runs `fn` inside one transaction whose row-level-security settings are set
 * to `ctx`. The settings are transaction-local (set_config(..., true)), so they
 * disappear when the transaction ends and can never stick to a pooled
 * connection. `client` exists so tests can pass a one-connection pool.
 */
export async function withTenant<T>(
  ctx: TenantContext,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  client: PrismaClient = db,
  options?: { timeout?: number },
): Promise<T> {
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`select set_config('app.organization_id', ${ctx.organizationId ?? ""}, true),
                              set_config('app.user_id', ${ctx.userId ?? ""}, true)`;
    return fn(tx);
  }, options);
}
