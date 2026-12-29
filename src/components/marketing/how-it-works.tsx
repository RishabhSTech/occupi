import { Home, Inbox, Link2 } from "lucide-react";
import Link from "next/link";
import { IconDisc, SectionHead } from "./infographics";

const STEPS = [
  { title: "Add your homes", line: "Name, city, nightly price.", icon: Home, help: "/help/publish-your-property" },
  { title: "Connect your inbox", line: "With an app password.", icon: Inbox, help: "/help/connect-booking-email" },
  { title: "Swap calendar links", line: "Copy one, paste one.", icon: Link2, help: "/help/sync-calendars" },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="wrap py-16 sm:py-24">
      <SectionHead id="how-title" title="Set up once, in three steps" />
      <ol className="relative mt-12 grid gap-10 md:grid-cols-3">
        <span aria-hidden className="absolute top-10 right-[17%] left-[17%] hidden border-t-[6px] border-dotted border-direct/40 md:block" />
        {STEPS.map((s, i) => (
          <li key={s.title} className="relative flex flex-col items-center text-center">
            <span className="relative">
              <IconDisc icon={s.icon} tone="direct" size="lg" />
              <span aria-hidden className="absolute -top-1 -right-3 grid size-8 place-items-center rounded-full border-4 border-white bg-marigold text-sm font-bold text-ink">{i + 1}</span>
            </span>
            <h3 className="mt-4 text-2xl">{s.title}</h3>
            <p className="mt-1 text-muted-foreground">{s.line}</p>
            <Link href={s.help} className="link mt-2 text-sm">How to</Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
