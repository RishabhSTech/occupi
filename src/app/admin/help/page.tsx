import Link from "next/link";
import { ShowMeAroundButton } from "@/bo/components/admin/guided-tour";
import { visibleNavFor } from "@/bo/lib/admin/nav";
import { roleFor } from "@/bo/lib/auth/roles";
import { TestDataButton } from "@/components/admin/test-data-buttons";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { hasTestData } from "@/lib/onboarding/test-data";
import { testLabelsHidden } from "@/lib/onboarding/demo-labels";
import { TestLabelsButton } from "@/components/admin/test-labels-button";

const STEPS = [
  { href: "/admin/properties", title: "Add your home", text: "Open Properties and fill in its name, city, how many it sleeps and the price for a night." },
  { href: "/admin/properties", title: "Add photos and details", text: "On the home, add photo links on Overview and amenities and rules on Listing. The first photo is the one guests see first." },
  { href: "/admin/pricing", title: "Set weekend and festival prices", text: "Open Pricing. Add a weekend percentage, or a fixed price for chosen nights." },
  { href: "/admin/properties", title: "Put the home live", text: "Set its status to Live. Your first home is free for a month, then ask to pay on Billing." },
  { href: "/admin/integrations", title: "Connect Airbnb, Booking.com and Agoda", text: "Paste each site's calendar link, and give yours back to them, so a night is never sold twice." },
  { href: "/admin/finance/expenses", title: "Log what you spend", text: "Add each bill as you pay it. Finance then shows the profit for every home." },
  { href: "/admin/operations", title: "Plan the cleaning", text: "Add your cleaners and give each turnover to one of them." },
  { href: "/admin/share", title: "Send guests your link", text: "Share your booking link or print the QR code." },
  { href: "/admin", title: "Check Home every morning", text: "See who arrives and leaves, and answer new requests." },
];

const QUESTIONS = [
  { q: "A guest phoned to book. What do I do?", a: "Press New, then Booking. Choose the home and dates, and type their name and the amount." },
  { q: "I need to keep some nights free.", a: "Open Calendar and use Block or unblock nights." },
  { q: "A guest wants different dates.", a: "Open the booking and press Edit." },
  { q: "Will guests see the test data?", a: "No. Test homes never appear on your booking site or in your calendar links, and nothing is sent to anyone." },
];

export default async function HelpPage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  const [testing, hidden] = await Promise.all([hasTestData(actor), testLabelsHidden()]);
  const allowed = new Set(visibleNavFor(roleFor(m.role)).map((i) => i.href));
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="How to use Occupi" description="Do these in order the first time." actions={<ShowMeAroundButton className="btn btn-primary" />} />
      {can(m.role, "property:write") && (
        <section aria-label="Practise first" className="panel flex flex-wrap items-center justify-between gap-4 p-4">
          <div>
            <h2>Practise first</h2>
            <p className="text-muted-foreground">{testing && hidden ? "Labels are hidden while you record." : testing ? "Test data is loaded. Remove it when you are done." : "Load two made-up homes with bookings, try everything, then remove them."}</p>
          </div>
          <span className="flex flex-wrap items-center gap-2">
            {testing && <TestLabelsButton hidden={hidden} />}
            {!(testing && hidden) && <TestDataButton loaded={testing} />}
          </span>
        </section>
      )}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <ol className="panel divide-y divide-border">
          {STEPS.filter((s) => allowed.has(s.href)).map((s, i) => (
            <li key={s.title} className="flex gap-4 p-4">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <h2>{s.title}</h2>
                <p className="text-muted-foreground">{s.text}</p>
              </div>
              <Link href={s.href} className="btn btn-secondary btn-sm self-center">Open</Link>
            </li>
          ))}
        </ol>
        <section aria-label="Common questions" className="panel divide-y divide-border">
          {QUESTIONS.filter((x) => !hidden || !x.q.includes("test data")).map((x) => (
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
