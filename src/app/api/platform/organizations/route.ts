import { type NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/auth/api-guard";
import { authenticatePlatformRequest } from "@/lib/platform/auth";
import { listOrganizations } from "@/lib/platform/organizations";

export async function GET(request: NextRequest) {
  const auth = await authenticatePlatformRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ organizations: await listOrganizations(auth.email) });
  } catch (error) {
    return errorResponse(error);
  }
}
