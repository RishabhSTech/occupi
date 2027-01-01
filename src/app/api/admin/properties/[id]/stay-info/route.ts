import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { saveStayInfo, stayInfoSchema } from "@/lib/stay/info";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = stayInfoSchema.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    await saveStayInfo(auth.actor, (await params).id, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
