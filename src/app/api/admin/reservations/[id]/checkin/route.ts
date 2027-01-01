import { type NextRequest, NextResponse } from "next/server";
import { errorResponse, authenticateRequest } from "@/lib/auth/api-guard";
import { can } from "@/lib/auth/permissions";
import { getCheckin } from "@/lib/checkin/service";
import { bookingUrl, groupUrl } from "@/lib/email/booking-link";

/** What the host sees about one booking's check-in, and the links to send the guest. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  const { organizationId, role } = auth.actor;
  if (!can(role, "reservation:write")) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const { id } = await params;
  try {
    const checkin = await getCheckin(organizationId, id);
    if (!checkin) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    return NextResponse.json({ ...checkin, stayUrl: bookingUrl(organizationId, id), groupUrl: groupUrl(organizationId, id) });
  } catch (error) {
    return errorResponse(error);
  }
}
