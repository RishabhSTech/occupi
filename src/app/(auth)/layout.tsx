import Link from "next/link";
import { CalendarDays, Mail, Phone } from "lucide-react";
import { Arms } from "@/components/marketing/infographics";
import { OccupiMark, Wordmark } from "@/components/site/occupi-mark";

const SOURCES = [
  { icon: Mail, tone: "bg-airbnb" },
  { icon: Mail, tone: "bg-booking" },
  { icon: Mail, tone: "bg-agoda" },
  { icon: Phone, tone: "bg-direct" },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="oc-theme grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="on-deep hidden flex-col justify-between bg-deep p-12 text-white lg:flex">
        <Link href="/" aria-label="Occupi home">
          <Wordmark />
        </Link>
        <div>
          <p className="text-center font-heading text-4xl leading-tight font-bold">Every booking on one calendar.</p>
          <div aria-hidden className="mx-auto mt-10 max-w-sm">
            <ul className="grid grid-cols-4">
              {SOURCES.map(({ icon: Icon, tone }) => (
                <li key={tone} className="grid place-items-center"><span className={`grid size-12 place-items-center rounded-full text-white ${tone}`}><Icon className="size-5" /></span></li>
              ))}
            </ul>
            <Arms count={4} from="top" className="mt-1 h-24 w-full" />
            <div className="grid place-items-center">
              <span className="grid size-28 place-items-center rounded-full bg-white"><OccupiMark className="size-16" /></span>
              <span className="h-8 w-2 bg-direct" />
              <span className="grid size-16 place-items-center rounded-full bg-marigold text-ink"><CalendarDays className="size-7" /></span>
            </div>
          </div>
        </div>
        <p className="text-white/65">Free for one property. No card needed.</p>
      </aside>
      <main className="flex flex-col items-center justify-center bg-mist p-5 sm:p-10">
        <Link href="/" aria-label="Occupi home" className="mb-8 lg:hidden">
          <Wordmark />
        </Link>
        <div className="panel w-full max-w-md p-6 sm:p-8">{children}</div>
      </main>
    </div>
  );
}
