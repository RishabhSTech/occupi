import Link from "next/link";
import { Wordmark } from "@/components/site/occupi-mark";

const BARS = [
  ["Asha", "bg-airbnb", "ml-0 w-2/5"],
  ["Rahul", "bg-booking", "ml-[30%] w-1/3"],
  ["Farah", "bg-[#0e8a62]", "ml-[52%] w-2/5"],
  ["Meera", "bg-agoda", "ml-[10%] w-1/2"],
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="oc-theme grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="on-deep hidden flex-col justify-between bg-deep p-12 text-white lg:flex">
        <Link href="/" aria-label="Occupi home">
          <Wordmark />
        </Link>
        <div>
          <p className="font-heading text-4xl leading-tight font-bold">Every booking on one calendar, and a booking site that is yours.</p>
          <div aria-hidden className="mt-10 flex max-w-md flex-col gap-3">
            {BARS.map(([name, tone, place]) => (
              <div key={name} className="rounded-xl bg-white/5 py-1">
                <span className={`flex h-9 items-center rounded-lg px-3 text-sm font-semibold ${tone} ${place}`}>{name}</span>
              </div>
            ))}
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
