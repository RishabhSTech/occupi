import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CheckCheck, MessageCircle } from "lucide-react";
import { FlowStrip } from "@/components/marketing/infographics";
import { contactFormReady } from "@/lib/marketing/contact";
import { ContactForm } from "./contact-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact", description: "Ask for a walkthrough of Occupi, or get help with your account." };

export default function ContactPage() {
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  const ready = contactFormReady();
  return (
    <section className="bg-mist">
      <div className="wrap grid gap-12 py-14 sm:py-20 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="text-4xl sm:text-6xl">Talk to us before you move your bookings</h1>
          <p className="mt-4 max-w-md text-lg">A walkthrough with your kind of setup.</p>
          <FlowStrip
            className="mt-10"
            label="How a walkthrough goes"
            nodes={[
              { label: "You tell us how you host", icon: MessageCircle, tone: "sun" },
              { label: "We show your calendar", icon: CalendarDays, tone: "direct" },
              { label: "You decide", icon: CheckCheck, tone: "deep" },
            ]}
          />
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
          <div className="panel self-start p-6 sm:p-8">
            <h2 className="text-2xl">Start with a free account</h2>
            <p className="mt-2 text-muted-foreground">
              The walkthrough form is not open yet. Create your free account, and if you want help moving your bookings in, send a note from the Billing screen and our team will contact you.
            </p>
            <Link href="/signin" className="btn btn-primary btn-lg mt-5">Start free</Link>
          </div>
        )}
      </div>
    </section>
  );
}
