import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse } from "@/lib/auth/api-guard";
import { removePhoto } from "@/lib/property/photos";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string; photoId: string }> }) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    await removePhoto(auth.actor, (await params).photoId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
