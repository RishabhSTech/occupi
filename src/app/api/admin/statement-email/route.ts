import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi } from "@/bo/lib/auth/guards";
import { FINANCE_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";

const schema = z.object({ on: z.boolean() });

/** Turns the month-end statement email on or off for this business. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the details." }, { status: 400 });
  const auth = await guardApi(FINANCE_ROLES);
  if ("error" in auth) return auth.error;
  await db.organization.update({ where: { id: auth.user.organizationId }, data: { statementEmail: parsed.data.on } });
  return NextResponse.json({ on: parsed.data.on });
}
