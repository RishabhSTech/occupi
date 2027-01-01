import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse } from "@/lib/auth/api-guard";
import { MAX_UPLOAD_BYTES } from "@/lib/property/photo-keys";
import { uploadPhoto } from "@/lib/property/photos";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 20_000) {
    return NextResponse.json({ error: "TOO_LARGE", message: "That photo is over 4 MB. Send a smaller one." }, { status: 413 });
  }
  const file = (await request.formData().catch(() => null))?.get("photo");
  if (!file || typeof file === "string") return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    return NextResponse.json(await uploadPhoto(auth.actor, (await params).id, new Uint8Array(await file.arrayBuffer())), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
