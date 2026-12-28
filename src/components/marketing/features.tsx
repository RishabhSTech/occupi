import { CalendarDays, Globe, Inbox, Receipt, Share2, Users } from "lucide-react";

const FEATURES = [
  { icon: CalendarDays, title: "Today screen", body: "Arrivals, departures, who is staying and the next seven nights, on your phone." },
  { icon: Inbox, title: "Email to booking", body: "OTA confirmation emails become bookings. Cancellations free the dates." },
  { icon: Globe, title: "Your booking site", body: "A clean page for every property on your own address, with your brand colour." },
  { icon: Share2, title: "Share and refer", body: "A link and QR code for guests, and a referral link for other hosts." },
  { icon: Users, title: "Team and owners", body: "Give staff the calendar, and property owners a read-only view on Pro." },
  { icon: Receipt, title: "GST invoices", body: "Every payment to Occupi comes with a proper GST invoice." },
];

export function Features() {
  return (
    <section aria-labelledby="feat-title" className="mx-auto max-w-6xl px-4 py-10">
      <h2 id="feat-title" className="text-center text-2xl font-semibold sm:text-3xl">Everything for one home or ten</h2>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <li key={title} className="rounded-2xl border border-border bg-card p-5">
            <Icon className="size-6 text-primary" aria-hidden />
            <h3 className="mt-3 font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
