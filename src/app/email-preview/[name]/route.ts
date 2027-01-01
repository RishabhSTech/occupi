/** Preview branch only, never merged: every email with made-up data, no sign-in. */
import { GUEST_TEMPLATES, isGuestTemplate, renderGuestEmail, sampleStay } from "@/lib/email/guest";
import { alertEmail, signInCodeEmail } from "@/lib/email/platform";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const host = { name: "Sunrise Stays", color: "#1f6f5c", phone: "+91 90000 00000", whatsapp: "", email: "hello@sunrise.example", siteUrl: "https://occupi.shrijantech.com" };
  const stay = { ...sampleStay({ name: "Lake House", place: "Assagao, Goa", address: "12 Lake Road, Assagao, Goa" }), viewUrl: "https://occupi.shrijantech.com/b/sample" };
  const email =
    name === "code" ? signInCodeEmail("123456", 10)
    : name === "alert" ? alertEmail({ title: "New enquiry: Lake House", body: "Sample Guest asked about Lake House.\nDates: 2027-01-15 to 2027-01-17 (2 nights), 2 guest(s).\nPhone: +91 90000 00000\n\nNothing is held on your calendar. Reply to the guest, and create the booking in Occupi if you accept.", path: "/admin/messages", business: "Sunrise Stays" })
    : isGuestTemplate(name) ? renderGuestEmail(name, stay, host)
    : null;
  if (!email) return new Response(["code", "alert", ...Object.keys(GUEST_TEMPLATES)].join("\n"));
  // The logo is not on the live site yet, so take it from this preview.
  const html = email.html.replace(/https:\/\/[^"]+(\/email\/occupi-logo\.png)/g, "$1");
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } });
}
