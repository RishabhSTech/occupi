import { ArrowRight, Check, X } from "lucide-react";
import { SectionTitle } from "./kit";

const BY_HAND = ["Copying each booking into a notebook or sheet", "Logging in to block dates on every other site", "Double bookings you hear about from the guest", "Paying commission again for a returning guest", "Searching chats for who arrives today"];

const FACTS = [
  { big: "1", title: "calendar", sub: "For every home and every source" },
  { big: "3", title: "sites read by email", sub: "Airbnb, Booking.com, Agoda, on Pro" },
  { big: "2-way", title: "calendar links", sub: "Booked here, closed there" },
  { big: "₹0", title: "first month", sub: "For your first home, once it is live" },
];

export function Compare() {
  return (
    <section aria-labelledby="cmp-title" className="wrap py-16 sm:py-24">
      <SectionTitle id="cmp-title" eyebrow="Less admin, more hosting" title="Spend less time copying." accent="More time hosting." center={false} />
      <div className="mt-10 grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1.15fr]">
        <div className="rounded-[1.75rem] bg-[#8b90a0] p-6 text-white sm:p-8">
          <p className="inline-block rounded-full border border-white/30 bg-white/10 px-4 py-1.5 text-xs font-bold tracking-widest uppercase">Without Occupi</p>
          <h3 className="mt-5 text-2xl">Hosting by hand</h3>
          <ul className="mt-5 flex flex-col gap-3.5">
            {BY_HAND.map((t) => (
              <li key={t} className="flex gap-3"><span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-white/20"><X className="size-3.5" /></span>{t}</li>
            ))}
          </ul>
          <ul aria-hidden className="mt-8 flex flex-wrap gap-2 text-sm font-semibold text-ink">
            {[["Notebook", "-rotate-3"], ["Spreadsheet", "rotate-2"], ["3 logins", "-rotate-2"], ["WhatsApp chats", "rotate-3"], ["Sticky notes", "-rotate-1"]].map(([t, r]) => (
              <li key={t} className={`rounded-xl bg-white/90 px-3.5 py-2 shadow-md ${r}`}>{t}</li>
            ))}
          </ul>
        </div>
        <span aria-hidden className="z-10 -my-8 grid size-14 place-items-center self-center justify-self-center rounded-full border-4 border-white bg-ink text-white lg:-mx-9 lg:my-0"><ArrowRight className="size-6 rotate-90 lg:rotate-0" /></span>
        <div className="lift rounded-[1.75rem] border border-border bg-white p-6 sm:p-8">
          <p className="inline-block rounded-full bg-tint px-4 py-1.5 text-xs font-bold tracking-widest text-direct uppercase">With Occupi</p>
          <h3 className="mt-5 text-2xl">Your homes, in one place</h3>
          <p className="mt-5 flex items-center gap-4 rounded-2xl bg-tint p-5"><b className="text-5xl text-direct">0%</b><span className="font-medium">commission on bookings from your own site</span></p>
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {FACTS.map((f) => (
              <li key={f.title} className="rounded-2xl border border-border p-4">
                <p className="leading-tight"><b className="text-2xl">{f.big}</b> <span className="font-semibold">{f.title}</span></p>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.sub}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-direct" />Unsure emails wait for you, and clashes get flagged.</p>
        </div>
      </div>
    </section>
  );
}
