import type { Metadata } from "next";

export const metadata: Metadata = { title: "Your data", description: "What Occupi stores, what it reads from your email and who can see it.", alternates: { canonical: "/privacy" } };

const SECTIONS: { title: string; points: string[] }[] = [
  {
    title: "What Occupi stores for a host",
    points: [
      "Your email address for signing in, your business details and branding.",
      "Your homes, prices, photo links, bookings, blocked nights and guests' names and contact details.",
      "Each business's records are kept apart by rules inside the database, so one host cannot read another's.",
    ],
  },
  {
    title: "Your booking inbox",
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
    points: [
      "A request to book carries the guest's name, phone number, dates and, if they give them, email and a message.",
      "That goes to the host whose site it is.",
    ],
  },
  {
    title: "Links and cookies",
    points: [
      "A calendar link you give to another site shows which nights are taken and nothing about the guest.",
      "Signing in sets one cookie that lasts 30 days. Occupi sets no advertising or tracking cookies.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="wrap max-w-3xl py-14 sm:py-20">
      <h1 className="text-4xl sm:text-5xl">Your data</h1>
      <p className="mt-4 text-lg text-muted-foreground">How the software handles information today, in plain words. It is not a formal privacy policy, and formal terms are not published yet.</p>
      {SECTIONS.map((s) => (
        <section key={s.title} className="mt-10 border-t border-border pt-6">
          <h2 className="text-2xl">{s.title}</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-lg leading-relaxed">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
