import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CheckCheck, MessageCircle } from "lucide-react";
import { contactFormReady } from "@/lib/marketing/contact";
import { ContactForm } from "./contact-form";

const STEPS = [
  { label: "You tell us how you host", icon: MessageCircle },
  { label: "We show your calendar", icon: CalendarDays },
  { label: "You decide", icon: CheckCheck },
];

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact", description: "Ask for a walkthrough of Occupi, or get help with your account." };

export default function ContactPage() {
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  const ready = contactFormReady();
  return (
    <section className="wash">
      <div className="wrap grid gap-12 py-14 sm:py-20 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="text-[2.5rem] sm:text-6xl">Talk to us <span className="accent">before you move</span></h1>
          <p className="mt-4 max-w-md text-lg text-muted-foreground">A walkthrough with your kind of setup, before your bookings move.</p>
          <ol className="mt-10 flex flex-col gap-3">
            {STEPS.map((t, i) => (
              <li key={t.label} className="card flex items-center gap-4 p-4">
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-tint text-direct"><t.icon className="size-5" /></span>
                <span className="font-bold">{t.label}</span>
                <span aria-hidden className="ml-auto text-sm font-bold text-muted-foreground">{i + 1}</span>
              </li>
            ))}
          </ol>
          {support && (
            <p className="mt-6 text-lg">
              Or write to <a className="link" href={`mailto:${support}`}>{support}</a>.
            </p>
          )}
          <p className="mt-6 text-muted-foreground">
            Stuck on a step? The <Link href="/help" className="link">help centre</Link> covers email, calendar links and publishing.
          </p>
        </div>
        {ready ? (
          <ContactForm />
        ) : (
          <div className="card lift self-start p-6 sm:p-9">
            <h2 className="text-2xl">Start with a free account</h2>
            <p className="mt-2 text-muted-foreground">
              The walkthrough form is not open yet. Create your free account, and if you want help moving your bookings in, send a note from the Billing screen and our team will contact you.
            </p>
            <Link href="/signin" className="btn btn-cta btn-lg mt-6">Start free</Link>
          </div>
        )}
      </div>
    </section>
  );
}
