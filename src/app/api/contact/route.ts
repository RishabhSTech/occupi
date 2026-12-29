import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getEmailSender } from "@/lib/email/send";
import { createRateLimiter } from "@/lib/site/rate-limit";

const allow = createRateLimiter({ limit: 5, windowMs: 60 * 60_000 });
const Body = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().max(254).pipe(z.email()),
  message: z.string().trim().min(10).max(2000),
  website: z.string().max(200).optional(), // honeypot: people never see it
});

export async function POST(request: NextRequest) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  if (parsed.data.website) return NextResponse.json({ ok: true });
  const to = process.env.SUPPORT_EMAIL || process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  if (!to) return NextResponse.json({ error: "NOT_CONFIGURED" }, { status: 503 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allow(ip)) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  const { name, email, message } = parsed.data;
  try {
    await getEmailSender().send(to, "Occupi contact form", `From: ${name} <${email}>\n\n${message}`);
  } catch (error) {
    console.error("Contact form email failed", error);
    return NextResponse.json({ error: "SEND_FAILED" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
