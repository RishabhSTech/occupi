import type { Metadata } from "next";
import { Bot, Cookie, Database, Filter, Inbox, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { FlowStrip, IconDisc } from "@/components/marketing/infographics";

export const metadata: Metadata = { title: "Your data", description: "What Occupi stores, what it reads from your email and who can see it.", alternates: { canonical: "/privacy" } };

const SECTIONS: { title: string; icon: LucideIcon; points: string[] }[] = [
  {
    title: "What Occupi stores for a host",
    icon: Database,
    points: [
      "Your email address for signing in, your business details and branding.",
      "Your homes, prices, photo links, bookings, blocked nights and guests' names and contact details.",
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

export default function PrivacyPage() {
  return (
    <div className="wrap max-w-4xl py-14 sm:py-20">
      <h1 className="text-center text-4xl sm:text-5xl">Your data</h1>
      <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">How the software handles information today. Not a formal privacy policy: formal terms are not published yet.</p>
      <FlowStrip
        className="mt-10"
        label="What happens to a booking email"
        nodes={[
          { label: "Your inbox", sub: "Only if you connect it", icon: Inbox, tone: "direct" },
          { label: "3 senders", sub: "Airbnb, Booking.com, Agoda", icon: Filter, tone: "airbnb" },
          { label: "AI reads", sub: "Claude, by Anthropic", icon: Bot, tone: "sun" },
          { label: "Summary kept", sub: "Not the full email", icon: ShieldCheck, tone: "deep" },
        ]}
      />
      <div className="mt-14 grid gap-4 md:grid-cols-2">
        {SECTIONS.map((s) => (
          <section key={s.title} className="rounded-3xl border border-border p-6">
            <IconDisc icon={s.icon} />
            <h2 className="mt-4 text-xl">{s.title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}
