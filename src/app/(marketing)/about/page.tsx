import type { Metadata } from "next";
import Link from "next/link";
import { FinalCta } from "@/components/marketing/final-cta";

export const metadata: Metadata = { title: "About", description: "Occupi is software for homestay and villa hosts in India, built from a working homestay business.", alternates: { canonical: "/about" } };

const PRINCIPLES = [
  ["Your guest is yours", "A guest who books on your site deals with you, pays you, and can come back to you. Occupi takes no commission."],
  ["Say what it cannot do", "Calendar links are slower than a direct channel connection, and guests cannot pay online yet. We would rather you know that before you sign up."],
  ["Nothing is held hostage", "Moving back to Free deletes nothing. Your calendars and bookings keep working."],
  ["One host never sees another", "Every business's homes, guests and bookings are kept apart inside the database itself."],
];

export default function AboutPage() {
  return (
    <>
      <div className="bg-mist">
        <div className="wrap py-14 sm:py-24">
          <h1 className="max-w-[16ch] text-4xl sm:text-6xl">Small hosts deserve the tools big brands have</h1>
          <div className="mt-8 grid max-w-4xl gap-6 text-lg leading-relaxed md:grid-cols-2">
            <p>Running three homes is a real business. It is also bookings in four apps, a notebook by the phone and a WhatsApp chat that holds the only copy of who is arriving on Friday.</p>
            <p>Occupi started inside a homestay business in Indore. The system built to run those stays is now being made available to any host: one calendar, bookings read from email, and a booking site of your own.</p>
          </div>
        </div>
      </div>
      <section aria-labelledby="principles" className="wrap py-16 sm:py-20">
        <h2 id="principles" className="text-3xl sm:text-4xl">What we hold ourselves to</h2>
        <dl className="mt-8">
          {PRINCIPLES.map(([t, d]) => (
            <div key={t} className="grid gap-2 border-t border-border py-6 md:grid-cols-[1fr_1.6fr] md:gap-10">
              <dt className="font-heading text-2xl font-semibold">{t}</dt>
              <dd className="text-lg text-muted-foreground">{d}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-lg">
          Want to see it first? <Link href="/contact" className="link">Talk to us</Link>.
        </p>
      </section>
      <FinalCta />
    </>
  );
}
