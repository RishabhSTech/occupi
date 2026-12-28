import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { addPhoto, listPhotos, reorderPhotos } from "@/lib/property/photos";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ photos: await listPhotos(auth.actor, (await params).id) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = z.object({ url: z.string(), alt: z.string().optional() }).safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    return NextResponse.json(await addPhoto(auth.actor, (await params).id, parsed.data), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = z.object({ order: z.array(z.string()) }).safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    await reorderPhotos(auth.actor, (await params).id, parsed.data.order);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
