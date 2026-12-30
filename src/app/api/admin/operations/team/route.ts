import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi } from "@/bo/lib/auth/guards";
import { CLEANING_MANAGE_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";
import { addTeamMember, TeamError } from "@/bo/lib/team";

const schema = z.object({
  name: z.string().trim().min(2, "Enter their name."),
  phone: z.string().trim().max(20).optional(),
  email: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")),
});

/** Adds a cleaner: the most limited role, so operations staff may do it. */
export async function POST(request: Request) {
  const auth = await guardApi(CLEANING_MANAGE_ROLES, "Only the operations team can add cleaners.");
  if ("error" in auth) return auth.error;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the details." }, { status: 400 });
  const { name, phone, email } = parsed.data;
  try {
    const member = await addTeamMember({ name, phone: phone || null, email: email || null, role: "CLEANER" });
    await db.auditLog.create({
      data: { userId: auth.user.id, userName: auth.user.name, action: "USER_CREATED", entityType: "User", entityId: member.id, summary: `${name} added to the cleaning team` },
    });
    return NextResponse.json({ id: member.id }, { status: 201 });
  } catch (error) {
    if (error instanceof TeamError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Adding cleaner failed", error);
    return NextResponse.json({ error: "Could not add that person." }, { status: 500 });
  }
}
