import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi } from "@/bo/lib/auth/guards";
import { FINANCE_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";

const schema = z.object({
  name: z.string().trim().min(2, "Enter their name.").max(80),
  type: z.enum(["OWNER", "INVESTOR", "PARTNER"]),
  contact: z.string().trim().max(120).default(""),
  propertyId: z.string().min(1, "Pick a home."),
  investmentAmount: z.number().min(0, "The amount can't be negative.").max(9_999_999_999),
  ownershipPercent: z.number().min(0).max(100, "A share can't be more than 100%.").nullable().default(null),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the details." }, { status: 400 });
  const auth = await guardApi(FINANCE_ROLES);
  if ("error" in auth) return auth.error;
  const data = parsed.data;

  const property = await db.property.findUnique({ where: { id: data.propertyId }, select: { id: true } });
  if (!property) return NextResponse.json({ error: "That home no longer exists." }, { status: 404 });

  const isEmail = data.contact.includes("@");
  const owner = await db.$transaction(async (tx) => {
    const created = await tx.stakeholder.create({
      data: { name: data.name, type: data.type, email: isEmail ? data.contact : null, phone: isEmail ? null : data.contact || null },
      select: { id: true },
    });
    await tx.stakeholderProperty.create({
      data: {
        stakeholderId: created.id,
        propertyId: property.id,
        investmentAmount: data.investmentAmount,
        ownershipPercent: data.ownershipPercent,
      },
    });
    return created;
  });
  return NextResponse.json({ id: owner.id });
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Who should be removed?" }, { status: 400 });
  const auth = await guardApi(FINANCE_ROLES);
  if ("error" in auth) return auth.error;
  const { count } = await db.stakeholder.deleteMany({ where: { id } });
  if (!count) return NextResponse.json({ error: "They were already removed." }, { status: 404 });
  return NextResponse.json({ id });
}
