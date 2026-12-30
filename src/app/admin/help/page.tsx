import Link from "next/link";
import { ShowMeAroundButton } from "@/components/admin/guided-tour";
import { navItemsFor } from "@/components/admin/nav-items";
import { TestDataButton } from "@/components/admin/test-data-buttons";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { hasTestData } from "@/lib/onboarding/test-data";

const STEPS = [
  { href: "/admin/properties", title: "Add your home", text: "Open Homes and fill in its name, city, how many it sleeps and the price for a night." },
  { href: "/admin/properties", title: "Add photos and details", text: "On the home, choose Photos and details. The first photo is the one guests see first." },
  { href: "/admin/prices", title: "Set weekend and festival prices", text: "Open Prices. Add a weekend percentage, or a fixed price for chosen nights." },
  { href: "/admin/billing", title: "Put the home live", text: "Ask to pay on Billing. Once live, the home shows on your booking site and takes bookings." },
  { href: "/admin/integrations", title: "Connect Airbnb, Booking.com and Agoda", text: "Paste each site's calendar link, and give yours back to them, so a night is never sold twice." },
  { href: "/admin/share", title: "Send guests your link", text: "Share your booking link or print the QR code." },
  { href: "/admin", title: "Check Home every morning", text: "See who arrives and leaves, and answer new requests." },
];

const QUESTIONS = [
  { q: "A guest phoned to book. What do I do?", a: "Press Add a booking, choose the home and dates, and type their name. The price appears on its own." },
  { q: "I need to keep some nights free.", a: "Open Calendar and use Block or unblock nights." },
  { q: "A guest wants different dates.", a: "Open the booking and use Change dates." },
  { q: "Will guests see the test data?", a: "No. Test homes never appear on your booking site or in your calendar links, and nothing is sent to anyone." },
];

export default async function HelpPage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const testing = await hasTestData(actor);
  const allowed = new Set(navItemsFor(m.role).map((i) => i.href));
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="How to use Occupi" description="Do these in order the first time." actions={<ShowMeAroundButton className="btn btn-primary" />} />
      {can(m.role, "property:write") && (
        <section aria-label="Practise first" className="panel flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <h2>Practise first</h2>
            <p className="text-muted-foreground">{testing ? "Test data is loaded. Remove it when you are done." : "Load two made-up homes with bookings, try everything, then remove them."}</p>
          </div>
          <TestDataButton loaded={testing} />
        </section>
      )}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <ol className="panel divide-y divide-border">
          {STEPS.filter((s) => allowed.has(s.href)).map((s, i) => (
            <li key={s.title} className="flex gap-3 p-4">
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <h2>{s.title}</h2>
                <p className="text-muted-foreground">{s.text}</p>
              </div>
              <Link href={s.href} className="btn btn-secondary btn-sm self-center">Open</Link>
            </li>
          ))}
        </ol>
        <section aria-label="Common questions" className="panel divide-y divide-border">
          {QUESTIONS.map((x) => (
            <details key={x.q} className="p-4">
              <summary className="cursor-pointer font-semibold">{x.q}</summary>
              <p className="mt-2 text-muted-foreground">{x.a}</p>
            </details>
          ))}
        </section>
      </div>
    </div>
  );
}
