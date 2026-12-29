import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { MAX_PHOTO_BYTES } from "@/lib/property/photo-file";
import { addPhoto, listPhotos, reorderPhotos, uploadPhoto } from "@/lib/property/photos";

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

/** The request body, or null as soon as it passes `max` bytes. */
async function readCapped(request: NextRequest, max: number): Promise<Uint8Array | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (!request.body) return new Uint8Array();
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > max) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Adds a photo: either a file as the raw body (`Content-Type: image/*`, description in `?alt=`),
 * or JSON `{ url, alt }` for a link. Neither content type can be sent cross-site without a preflight.
 */
export async function POST(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  if (request.headers.get("content-type")?.startsWith("image/")) {
    try {
      const bytes = await readCapped(request, MAX_PHOTO_BYTES);
      if (!bytes) return NextResponse.json({ error: "TOO_LARGE", message: "That photo is too large. The limit is 4 MB." }, { status: 413 });
      const alt = request.nextUrl.searchParams.get("alt") ?? undefined;
      return NextResponse.json(await uploadPhoto(auth.actor, (await params).id, { bytes, alt }), { status: 201 });
    } catch (error) {
      return errorResponse(error);
    }
  }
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
