import "server-only";
import { cookies, headers } from "next/headers";
import type { Prisma, PrismaClient } from "@prisma/client";
import { findMembership, type Membership } from "@/lib/auth/guards";
import { readSession, SESSION_COOKIE } from "@/lib/auth/session";
import { db as appDb } from "@/lib/db/client";
import { ORG_SLUG_HEADER } from "@/lib/tenancy/request-headers";

/**
 * The database as the back office sees it: every query runs inside a transaction
 * scoped to the business of the current request, so row-level security does the
 * separating. Signed out, or not a member, means there is no business and nothing
 * can be read or written.
 *
 * Tables without row-level security (people, sign-in codes, referrals) are closed
 * here on purpose: reach people through their membership (see ./team).
 */

const memo = new WeakMap<object, Promise<Membership | null>>();

export async function currentMembership(): Promise<Membership | null> {
  const [requestHeaders, jar] = await Promise.all([headers(), cookies()]);
  let found = memo.get(requestHeaders);
  if (!found) {
    found = (async () => {
      const session = await readSession(jar.get(SESSION_COOKIE)?.value);
      const slug = requestHeaders.get(ORG_SLUG_HEADER);
      return session && slug ? findMembership(session.userId, slug) : null;
    })();
    memo.set(requestHeaders, found);
  }
  return found;
}

type TxOptions = { timeout?: number; maxWait?: number; isolationLevel?: Prisma.TransactionIsolationLevel };
type Run = (tx: Prisma.TransactionClient) => Promise<unknown>;

async function scoped<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, options?: TxOptions): Promise<T> {
  const membership = await currentMembership();
  if (!membership) throw new Error("No business is selected for this request.");
  return appDb.$transaction(async (tx) => {
    await tx.$queryRaw`select set_config('app.organization_id', ${membership.organizationId}, true),
                              set_config('app.user_id', ${membership.userId}, true)`;
    return fn(tx);
  }, options);
}

const RUN = Symbol("run");
type Pending = PromiseLike<unknown> & { [RUN]: Run };

/** A query that starts only when awaited, so `$transaction([a, b])` can run both together. */
function pending(run: Run): Pending & Promise<unknown> {
  let started: Promise<unknown> | undefined;
  const start = () => (started ??= scoped(run));
  return {
    [RUN]: run,
    then: (ok, fail) => start().then(ok, fail),
    catch: (fail: (e: unknown) => unknown) => start().catch(fail),
    finally: (done: () => void) => start().finally(done),
    [Symbol.toStringTag]: "Promise",
  } as Pending & Promise<unknown>;
}

const CLOSED = new Set(["user", "otpCode", "referralCredit"]);
type Method = (...args: unknown[]) => Promise<unknown>;

export const db = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (typeof prop !== "string" || prop === "then") return undefined;
    if (CLOSED.has(prop)) throw new Error(`The back office cannot query "${prop}" directly.`);
    if (prop === "$transaction") {
      return (work: Pending[] | ((tx: Prisma.TransactionClient) => Promise<unknown>), options?: TxOptions) =>
        typeof work === "function"
          ? scoped(work, options)
          : scoped(async (tx) => {
              const results: unknown[] = [];
              for (const query of work) results.push(await query[RUN](tx));
              return results;
            }, options);
    }
    if (prop === "$queryRaw" || prop === "$executeRaw") {
      return (...args: unknown[]) => pending((tx) => (tx[prop] as unknown as Method)(...args));
    }
    return new Proxy({}, {
      get(_model, method) {
        return (args?: unknown) =>
          pending((tx) => (tx[prop as keyof typeof tx] as unknown as Record<string, Method>)[method as string](args));
      },
    });
  },
});
