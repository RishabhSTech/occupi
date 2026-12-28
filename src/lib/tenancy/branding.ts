import "server-only";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";

export type Branding = { name: string; tagline: string; brandColor: string; contactPhone: string; contactEmail: string; whatsapp: string };

const PHONE = /^[0-9+\- ]{0,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(input: Branding): Branding {
  const name = String(input.name ?? "").trim();
  if (name.length < 1 || name.length > 80) throw new Error("Business name must be 1 to 80 characters.");
  const tagline = String(input.tagline ?? "").trim();
  if (tagline.length > 120) throw new Error("Tagline can be at most 120 characters.");
  const brandColor = String(input.brandColor ?? "").trim().toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(brandColor)) throw new Error("Choose a colour like #1f6f5c");
  const contactPhone = String(input.contactPhone ?? "").trim();
  const whatsapp = String(input.whatsapp ?? "").trim();
  if (!PHONE.test(contactPhone) || !PHONE.test(whatsapp)) throw new Error("Phone numbers can use digits, spaces, + and - only (20 characters at most).");
  const contactEmail = String(input.contactEmail ?? "").trim();
  if (contactEmail && (contactEmail.length > 120 || !EMAIL.test(contactEmail))) throw new Error("Enter a valid contact email.");
  return { name, tagline, brandColor, contactPhone, contactEmail, whatsapp };
}

const select = { name: true, tagline: true, brandColor: true, contactPhone: true, contactEmail: true, whatsapp: true } as const;

export async function getBranding(actor: Actor): Promise<Branding> {
  assertCan(actor, "property:read");
  return withTenant(actor, (tx) => tx.organization.findUniqueOrThrow({ where: { id: actor.organizationId }, select }));
}

export async function updateBranding(actor: Actor, input: Branding): Promise<Branding> {
  assertCan(actor, "property:write");
  const data = clean(input);
  return withTenant(actor, (tx) => tx.organization.update({ where: { id: actor.organizationId }, data, select }));
}
