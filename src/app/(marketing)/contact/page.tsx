import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/marketing/page-intro";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = { title: "Contact | Occupi", description: "Ask about Occupi or get help moving your bookings in." };

export default function ContactPage() {
  return (
    <>
      <PageIntro title="Talk to us" lead="A question before you sign up, or help moving your bookings in. Write it here." />
      <section aria-label="Contact form" className="mx-auto max-w-xl px-4 py-12">
        <ContactForm />
        <p className="mt-6 text-sm text-muted-foreground">Setting something up? <Link href="/help" className="underline">The help page</Link> may answer it faster.</p>
      </section>
    </>
  );
}
