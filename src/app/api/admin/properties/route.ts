import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi } from "@/bo/lib/auth/guards";
import { INVENTORY_ROLES } from "@/bo/lib/auth/roles";
import { currentActor } from "@/bo/lib/booking/actor";
import { db } from "@/bo/lib/db";
import { LimitError } from "@/lib/billing/entitlements";
import { createProperty } from "@/lib/property/properties";

const schema = z.object({
  name: z.string().trim().min(2, "Give the property a name."),
  propertyType: z.enum(["VILLA", "APARTMENT", "HOME", "COTTAGE"]),
  locationArea: z.string().trim().max(80).default(""),
  city: z.string().trim().min(2, "Enter the city."),
  state: z.string().trim().min(2, "Enter the state."),
  addressLine: z.string().default(""),
  description: z.string().default(""),
  tagline: z.string().max(120).optional(),
  maxGuests: z.number().int().min(1),
  bedrooms: z.number().int().min(0),
  bathrooms: z.number().int().min(0),
  beds: z.number().int().min(1),
  basePrice: z.number().positive("Base price must be greater than zero."),
  cleaningFee: z.number().min(0).default(0),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the property details." }, { status: 400 });
  }
  const auth = await guardApi(INVENTORY_ROLES, "Only the owner or a manager can add properties.");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { propertyType, locationArea, tagline, ...input } = parsed.data;

  try {
    const result = await createProperty(await currentActor(), { ...input, tagline: tagline ?? "" });
    if (!result.ok) return NextResponse.json({ error: "A property with that name already exists. Try another name." }, { status: 409 });
    const { id, slug, name } = result.property;
    await db.property.update({ where: { id }, data: { propertyType, locationArea } });
    await db.auditLog.create({
      data: { userId: user.id, userName: user.name, action: "PROPERTY_CREATED", entityType: "Property", entityId: id, summary: `${name} added` },
    });
    return NextResponse.json({ id, slug });
  } catch (error) {
    if (error instanceof LimitError) return NextResponse.json({ error: "Your plan's limit for homes is reached. See Billing." }, { status: 402 });
    console.error("Property creation failed", error);
    return NextResponse.json({ error: "Could not create the property." }, { status: 500 });
  }
}
