import "server-only";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";

export async function referralLinkFor(actor: Actor): Promise<{ code: string; url: string }> {
  assertCan(actor, "property:write");
  const org = await withTenant(actor, (tx) => tx.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select: { referralCode: true } }));
  const root = process.env.APP_ROOT_DOMAIN ?? "";
  const base = process.env.NEXT_PUBLIC_MARKETING_URL ?? `${root.includes("localhost") ? "http" : "https"}://${root}`;
  return { code: org.referralCode, url: `${base}/start?ref=${org.referralCode}` };
}
