import type { Metadata } from "next";
import Link from "next/link";
import { Faq } from "@/components/marketing/faq";
import { PageIntro } from "@/components/marketing/page-intro";

export const metadata: Metadata = { title: "Help | Occupi", description: "Set up your stay, connect your inbox and calendars, and go live." };

const GUIDES: { id: string; title: string; steps: string[] }[] = [
  { id: "start", title: "Get your first property live", steps: ["Press Get started and enter your email. We send a 6-digit code, then you choose a password.", "Name your business. That also picks your site address.", "Add your property: name, place, how many it sleeps and the nightly price.", "Choose a photo from your phone, then press Make it live. A property goes live once it is paid for."] },
  { id: "inbox", title: "Connect your booking inbox", steps: ["In your email account, create an app password. For Gmail this needs 2-step verification.", "Open Inbox and calendars in Occupi.", "Choose your email provider, then enter the address and the app password.", "Occupi tests the login before saving, then checks about every 5 minutes."] },
  { id: "calendars", title: "Keep calendars in step", steps: ["On the other site, copy the calendar export (iCal) link of your listing.", "In Inbox and calendars, choose the property and the site, paste the link and save.", "Still there, create an Occupi link for the same site.", "Paste that link into the other site's calendar import."] },
  { id: "team", title: "Add your team", steps: ["Open Team. Only the business owner sees it.", "Enter their email and pick a role.", "Ask them to press Get started and sign in with that email. They get a code once, then choose a password."] },
  { id: "pro", title: "Move to Pro", steps: ["Open Billing and send an upgrade request.", "Our team confirms your payment and switches your plan.", "Your GST invoice appears on the same page."] },
];

export default function HelpPage() {
  return (
    <>
      <PageIntro title="Help" lead="Short guides for the things hosts set up first.">
        <ul className="mt-6 flex flex-wrap gap-2">
          {GUIDES.map((g) => <li key={g.id}><a href={`#${g.id}`} className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-3 text-sm font-medium">{g.title}</a></li>)}
        </ul>
      </PageIntro>
      <div className="mx-auto max-w-3xl px-4 pt-8">
        {GUIDES.map((g) => (
          <section key={g.id} id={g.id} aria-labelledby={`${g.id}-t`} className="border-b border-border py-8">
            <h2 id={`${g.id}-t`} className="text-2xl">{g.title}</h2>
            <ol className="mt-3 list-decimal pl-5">{g.steps.map((s) => <li key={s} className="py-1">{s}</li>)}</ol>
          </section>
        ))}
        <p className="pt-8">Still stuck? <Link href="/contact" className="font-semibold underline">Write to us</Link>.</p>
      </div>
      <Faq />
    </>
  );
}
