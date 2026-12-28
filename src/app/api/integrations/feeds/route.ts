import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { addFeed, listFeeds } from "@/lib/ical/feeds";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    const propertyId = request.nextUrl.searchParams.get("propertyId") ?? undefined;
    return NextResponse.json({ feeds: await listFeeds(auth.actor, propertyId) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  try {
    const feed = await addFeed(auth.actor, body as Parameters<typeof addFeed>[1]);
    return NextResponse.json({ feed }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
