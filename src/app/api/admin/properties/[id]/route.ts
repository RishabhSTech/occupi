import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { guardApi } from "@/bo/lib/auth/guards";
import { INVENTORY_ROLES, SETTINGS_ROLES } from "@/bo/lib/auth/roles";
import { currentActor } from "@/bo/lib/booking/actor";
import { db } from "@/bo/lib/db";
import { LimitError } from "@/lib/billing/entitlements";
import { setPropertyStatus, updateProperty } from "@/lib/property/properties";

const patchSchema = z.object({
  basePrice: z.number().positive("Base price must be greater than zero.").optional(),
  cleaningFee: z.number().min(0).optional(),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).optional(),
  excludeFromBackOffice: z.boolean().optional(),
});

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  const { id } = await params;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the property details." }, { status: 400 });
  }
  const { basePrice, cleaningFee, status, excludeFromBackOffice } = parsed.data;
  const auth = await guardApi(INVENTORY_ROLES);
  if ("error" in auth) return auth.error;
  const { user } = auth;
  try {
    const actor = await currentActor();
    if (basePrice !== undefined || cleaningFee !== undefined) await updateProperty(actor, id, { basePrice, cleaningFee });
    if (status !== undefined) await setPropertyStatus(actor, id, status);
    if (excludeFromBackOffice !== undefined) await db.property.update({ where: { id }, data: { excludeFromBackOffice } });
    const property = await db.property.findUniqueOrThrow({ where: { id }, select: { id: true, slug: true, name: true } });
    await db.auditLog.create({
      data: { userId: user.id, userName: user.name, action: "PROPERTY_DETAILS_UPDATED", entityType: "Property", entityId: id, summary: `${property.name} updated` },
    });
    return NextResponse.json({ slug: property.slug });
  } catch (error) {
    if (error instanceof LimitError) return NextResponse.json({ error: "This home needs to be paid for before it can go live. See Billing." }, { status: 402 });
    console.error("Property update failed", error);
    return NextResponse.json({ error: "Could not update the property." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  const auth = await guardApi(SETTINGS_ROLES, "Only the owner can delete properties.");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const property = await db.property.findUnique({ where: { id }, select: { id: true, name: true, _count: { select: { reservations: true } } } });
  if (!property) return NextResponse.json({ error: "Property not found." }, { status: 404 });
  if (property._count.reservations > 0) {
    return NextResponse.json({ error: "A home with bookings cannot be deleted. Archive it instead." }, { status: 409 });
  }
  try {
    await db.property.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return NextResponse.json({ error: "This home is linked to other records. Archive it instead." }, { status: 409 });
    }
    throw error;
  }
  await db.auditLog.create({
    data: { userId: user.id, userName: user.name, action: "PROPERTY_DELETED", entityType: "Property", entityId: id, summary: `${property.name} deleted` },
  });
  return NextResponse.json({ id });
}
