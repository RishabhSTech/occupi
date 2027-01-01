import "server-only";
import { z } from "zod";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";
import { assertSafeHost } from "@/lib/net/safe-fetch";
import { decryptForOrg, encryptForOrg } from "@/lib/secrets/crypto";
import { getEntitlements, getEntitlementsTx, LimitError } from "@/lib/billing/entitlements";
import { periodOf } from "./limits";
import type { ImapCredentials, LoginResult } from "./types";

const inputSchema = z.object({
  email: z.string().trim().email().max(254),
  imapHost: z.string().trim().min(1).max(253),
  imapPort: z.number().int().min(1).max(65535),
  imapSecure: z.boolean(),
  password: z.string().min(1).max(500),
});

export type ConnectInput = z.input<typeof inputSchema>;

/** Tests the login first; nothing is saved unless it works. Replaces any earlier connection of the organization. */
export async function connectMailbox(
  actor: Actor,
  input: ConnectInput,
  deps: { testLogin: (creds: ImapCredentials) => Promise<LoginResult> },
): Promise<{ ok: true } | { ok: false; error: string }> {
  assertCan(actor, "property:write");
  if (!(await getEntitlements(actor.organizationId)).limits.bookingInbox) throw new LimitError("bookingInbox");
  const data = inputSchema.parse(input);
  const host = assertSafeHost(data.imapHost);
  const login = await deps.testLogin({ host, port: data.imapPort, secure: data.imapSecure, user: data.email, pass: data.password });
  if (!login.ok) return { ok: false, error: login.error };
  const fields = {
    email: data.email,
    imapHost: host,
    imapPort: data.imapPort,
    imapSecure: data.imapSecure,
    passwordEncrypted: encryptForOrg(actor.organizationId, data.password),
    status: "CONNECTED" as const,
    consecutiveFailures: 0,
    lastError: null,
    leaseUntil: null,
    nextRunAt: new Date(),
  };
  await withTenant(actor, (tx) =>
    tx.mailboxConnection.upsert({
      where: { organizationId: actor.organizationId },
      create: { organizationId: actor.organizationId, ...fields },
      update: fields,
    }),
  );
  return { ok: true };
}

export async function disconnectMailbox(actor: Actor): Promise<void> {
  assertCan(actor, "property:write");
  await withTenant(actor, (tx) =>
    tx.mailboxConnection.updateMany({ data: { status: "DISCONNECTED", passwordEncrypted: "", leaseUntil: null } }),
  );
}

export type MailboxStatus = {
  connected: boolean;
  email: string;
  host: string;
  status: "CONNECTED" | "ERROR" | "DISCONNECTED";
  lastSyncAt: Date | null;
  lastError: string | null;
  emailsThisMonth: number;
  limit: number;
};

export async function getMailboxStatus(actor: Actor, now = new Date()): Promise<MailboxStatus | null> {
  assertCan(actor, "property:read");
  return withTenant(actor, async (tx) => {
    const row = await tx.mailboxConnection.findFirst();
    if (!row) return null;
    const usage = await tx.aiUsage.findUnique({
      where: { organizationId_period: { organizationId: actor.organizationId, period: periodOf(now) } },
    });
    return {
      connected: row.status !== "DISCONNECTED",
      email: row.email,
      host: row.imapHost,
      status: row.status,
      lastSyncAt: row.lastSyncAt,
      lastError: row.lastError,
      emailsThisMonth: usage?.emailsParsed ?? 0,
      limit: (await getEntitlementsTx(tx, actor.organizationId, now)).limits.aiEmailsPerMonth,
    };
  });
}

/** Credentials for the poller. Server-side only; never returned by an API. */
export async function loadCredentials(organizationId: string): Promise<ImapCredentials | null> {
  const row = await withTenant({ organizationId }, (tx) => tx.mailboxConnection.findFirst());
  if (!row || row.status === "DISCONNECTED" || !row.passwordEncrypted) return null;
  return { host: row.imapHost, port: row.imapPort, secure: row.imapSecure, user: row.email, pass: decryptForOrg(organizationId, row.passwordEncrypted) };
}
