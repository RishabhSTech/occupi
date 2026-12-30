import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi } from "@/bo/lib/auth/guards";
import { addTeamMember, changeTeamMember, TeamError } from "@/bo/lib/team";

const role = z.enum(["MANAGER", "STAFF", "CLEANER"]);
const addSchema = z.object({
  name: z.string().trim().min(2, "Enter their name."),
  email: z.string().trim().email("Enter a valid email.").optional().or(z.literal("")),
  phone: z.string().trim().max(20).optional(),
  role,
});
const changeSchema = z.object({ id: z.string().min(1), role });

async function run(work: () => Promise<unknown>) {
  const auth = await guardApi(["SUPER_ADMIN"], "Only the owner manages the team.");
  if ("error" in auth) return auth.error;
  try {
    return NextResponse.json((await work()) ?? { ok: true });
  } catch (error) {
    if (error instanceof TeamError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Team change failed", error);
    return NextResponse.json({ error: "Could not save that." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const parsed = addSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the details." }, { status: 400 });
  const d = parsed.data;
  return run(() => addTeamMember({ name: d.name, email: d.email || null, phone: d.phone || null, role: d.role }));
}

export async function PATCH(request: Request) {
  const parsed = changeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the details." }, { status: 400 });
  return run(() => changeTeamMember(parsed.data.id, parsed.data.role));
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Who should be removed?" }, { status: 400 });
  return run(() => changeTeamMember(id, null));
}
