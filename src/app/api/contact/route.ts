import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { teamEmail } from "@/lib/email/platform";
import { getEmailSender } from "@/lib/email/send";
import { contactFormReady, contactRecipient } from "@/lib/marketing/contact";
import { clientIp } from "@/lib/site/request";
import { createRateLimiter } from "@/lib/site/rate-limit";

const allow = createRateLimiter({ limit: 5, windowMs: 3_600_000 });

const oneLine = z.string().trim().transform((s) => s.replace(/[\r\n\t\u0000-\u001f\u2028\u2029]+/g, " "));
const Body = z.object({
  name: oneLine.pipe(z.string().min(1).max(80)),
  phone: oneLine.pipe(z.string().regex(/^[0-9+\- ]{7,20}$/)),
  email: z.union([z.literal(""), z.string().trim().pipe(z.email()).pipe(z.string().max(120))]),
  homes: oneLine.pipe(z.string().max(20)),
  message: z.string().trim().max(1500),
  website: z.string().max(200).optional(),
});

export async function POST(request: NextRequest) {
  if (!contactFormReady()) return NextResponse.json({ error: "NOT_CONFIGURED" }, { status: 503 });
  const text = await request.text();
  if (text.length > 8 * 1024) return NextResponse.json({ error: "TOO_LARGE" }, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  const d = parsed.data;
  if (d.website) return NextResponse.json({ ok: true }); // honeypot
  if (!allow(clientIp(request))) return NextResponse.json({ error: "TOO_MANY_REQUESTS" }, { status: 429 });
  try {
    const message = teamEmail({
      title: `Occupi walkthrough request from ${d.name}`,
      body: [`Name: ${d.name}`, `Phone: ${d.phone}`, d.email && `Email: ${d.email}`, d.homes && `Homes: ${d.homes}`, d.message && `\n${d.message}`].filter(Boolean).join("\n"),
    });
    await getEmailSender().send(contactRecipient()!, message.subject, message.text, { html: message.html });
  } catch (error) {
    console.error("[contact] send failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "SEND_FAILED" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
