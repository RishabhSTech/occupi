import type { Metadata } from "next";
import { ArrowRight, Bot, Cookie, Database, Filter, Inbox, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { PageHero } from "@/components/marketing/kit";

export const metadata: Metadata = { title: "Your data", description: "What Occupi stores, what it reads from your email and who can see it.", alternates: { canonical: "/privacy" } };

const SECTIONS: { title: string; icon: LucideIcon; points: string[] }[] = [
  {
    title: "What Occupi stores for a host",
    icon: Database,
    points: [
      "Your email address for signing in, your password in a scrambled form that cannot be read back, your business details and branding.",
      "Your homes, prices, photos, bookings, blocked nights and guests' names and contact details.",
      "Each business's records are kept apart by rules inside the database, so one host cannot read another's.",
    ],
  },
  {
    title: "Your booking inbox",
    icon: Inbox,
    points: [
      "Connecting a mailbox is optional. The app password and your calendar links are encrypted before they are stored.",
      "Occupi searches the inbox only for mail sent by Airbnb, Booking.com and Agoda.",
      "The subject and text of those emails are sent to an AI model (Claude, by Anthropic) to pick out names, dates and amounts.",
      "Occupi keeps the sender, subject, a short summary and what it did with each one. It does not keep the full email.",
      "Disconnecting removes the stored password.",
    ],
  },
  {
    title: "Guests on a booking site",
    icon: UserRound,
    points: [
      "A request to book carries the guest's name, phone number, dates and, if they give them, email and a message.",
      "That goes to the host whose site it is.",
    ],
  },
  {
    title: "Links and cookies",
    icon: Cookie,
    points: [
      "A calendar link you give to another site shows which nights are taken and nothing about the guest.",
      "Signing in sets one cookie that lasts 30 days. Occupi sets no advertising or tracking cookies.",
    ],
  },
];

const FLOW: { label: string; sub: string; icon: LucideIcon }[] = [
  { label: "Your inbox", sub: "Only if you connect it", icon: Inbox },
  { label: "3 senders", sub: "Airbnb, Booking.com, Agoda", icon: Filter },
  { label: "AI reads", sub: "Claude, by Anthropic", icon: Bot },
  { label: "Summary kept", sub: "Not the full email", icon: ShieldCheck },
];

export default function PrivacyPage() {
  return (
    <>
      <PageHero pill="Your data" icon={<ShieldCheck aria-hidden className="size-4" />} title="What happens to" accent="your data" intro="How the software handles information today. Not a formal privacy policy: formal terms are not published yet." primary={null}>
        <ol aria-label="What happens to a booking email" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FLOW.map((f, i) => (
            <li key={f.label} className="card relative p-6">
              <span aria-hidden className="grid size-12 place-items-center rounded-xl bg-tint text-direct"><f.icon className="size-6" /></span>
              <p className="mt-4 text-lg font-bold">{f.label}</p>
              <p className="text-muted-foreground">{f.sub}</p>
              {i < FLOW.length - 1 && <span aria-hidden className="absolute top-1/2 -right-4 z-10 hidden size-8 place-items-center rounded-full bg-ink text-white lg:grid"><ArrowRight className="size-4" /></span>}
            </li>
          ))}
        </ol>
      </PageHero>
      <div className="wrap grid max-w-5xl gap-4 pb-20 md:grid-cols-2">
        {SECTIONS.map((s) => (
          <section key={s.title} className="card p-7">
            <span aria-hidden className="grid size-12 place-items-center rounded-xl bg-tint text-direct"><s.icon className="size-6" /></span>
            <h2 className="mt-4 text-xl">{s.title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </section>
        ))}
      </div>
    </>
  );
}
