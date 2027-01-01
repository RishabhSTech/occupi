/** What a host writes for guests who are staying: Wi-Fi and how to get in. Shown only on the guest's own booking page. */
import "server-only";
import { z } from "zod";
import { assertCan, type Actor, NotFoundError } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";

export const stayInfoSchema = z.object({
  wifiName: z.string().trim().max(100),
  wifiPassword: z.string().trim().max(100),
  arrivalNote: z.string().trim().max(1000),
});
export type StayInfoInput = z.infer<typeof stayInfoSchema>;

const EMPTY: StayInfoInput = { wifiName: "", wifiPassword: "", arrivalNote: "" };

export async function getStayInfo(organizationId: string, propertyId: string): Promise<StayInfoInput> {
  const row = await withTenant({ organizationId }, (tx) => tx.stayInfo.findUnique({ where: { propertyId }, select: { wifiName: true, wifiPassword: true, arrivalNote: true } }));
  return row ?? EMPTY;
}

export async function saveStayInfo(actor: Actor, propertyId: string, input: StayInfoInput): Promise<void> {
  assertCan(actor, "property:write");
  const data = stayInfoSchema.parse(input);
  await withTenant({ organizationId: actor.organizationId }, async (tx) => {
    const property = await tx.property.findUnique({ where: { id: propertyId }, select: { id: true } });
    if (!property) throw new NotFoundError("Property");
    await tx.stayInfo.upsert({ where: { propertyId }, create: { propertyId, organizationId: actor.organizationId, ...data }, update: data });
  });
}
