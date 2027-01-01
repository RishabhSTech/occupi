import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi } from "@/bo/lib/auth/guards";
import { INVENTORY_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";
import { HOLIDAYS } from "@/lib/pricing/holidays";

const schema = z.object({ id: z.string().refine((id) => HOLIDAYS.some((h) => h.id === id)), on: z.boolean() });

/** Switches one holiday's price suggestions on or off for this business. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the details." }, { status: 400 });
  const auth = await guardApi(INVENTORY_ROLES);
  if ("error" in auth) return auth.error;
  const { id, on } = parsed.data;
  const where = { id: auth.user.organizationId };
  const { offHolidays } = await db.organization.findUniqueOrThrow({ where, select: { offHolidays: true } });
  const rest = offHolidays.filter((h) => h !== id);
  await db.organization.update({ where, data: { offHolidays: on ? rest : [...rest, id] } });
  return NextResponse.json({ id, on });
}
