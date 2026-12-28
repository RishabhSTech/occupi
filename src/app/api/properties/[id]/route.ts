import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { getProperty, setPropertyStatus, updateProperty } from "@/lib/property/properties";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ property: await getProperty(auth.actor, (await params).id) });
  } catch (error) {
    return errorResponse(error);
  }
}

const Patch = z.object({ status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional() }).passthrough();

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const parsed = Patch.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  const { status, ...fields } = parsed.data;
  const { id } = await params;
  try {
    let property = await getProperty(auth.actor, id);
    if (Object.keys(fields).length > 0) property = { ...property, ...(await updateProperty(auth.actor, id, fields)) };
    if (status) property = { ...property, ...(await setPropertyStatus(auth.actor, id, status)) };
    return NextResponse.json({ property });
  } catch (error) {
    return errorResponse(error);
  }
}
