import { type NextRequest, NextResponse } from "next/server";
import { authenticateRequest, errorResponse, readJson } from "@/lib/auth/api-guard";
import { connectMailbox, disconnectMailbox, getMailboxStatus } from "@/lib/mailbox/connection";
import { imapFetcher } from "@/lib/mailbox/imap";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    return NextResponse.json({ mailbox: await getMailboxStatus(auth.actor) });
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
    const result = await connectMailbox(auth.actor, body as Parameters<typeof connectMailbox>[1], { testLogin: (c) => imapFetcher.testLogin(c) });
    if (!result.ok) return NextResponse.json({ error: "LOGIN_FAILED", message: result.error }, { status: 400 });
    return NextResponse.json({ mailbox: await getMailboxStatus(auth.actor) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth.ok) return auth.response;
  try {
    await disconnectMailbox(auth.actor);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
