import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { CHANNEL_NAME, ChannelMark, type Channel } from "@/components/marketing/kit";
import { Wordmark } from "@/components/site/occupi-mark";

const ROWS: Channel[] = ["airbnb", "booking", "agoda", "phone"];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="oc-theme grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="on-deep relative m-4 hidden flex-col justify-between overflow-hidden rounded-[2rem] bg-night p-10 text-white lg:flex">
        <span aria-hidden className="absolute inset-0 [background-image:radial-gradient(rgb(255_255_255_/_0.09)_1px,transparent_1px)] [background-size:18px_18px]" />
        <span aria-hidden className="absolute -top-24 -right-16 size-80 rounded-full bg-direct/50 blur-3xl" />
        <Link href="/" aria-label="Occupi home" className="relative">
          <Wordmark />
        </Link>
        <div className="relative mx-auto w-full max-w-md">
          <p className="text-[2.5rem] leading-tight font-bold">Every booking on <span className="accent">one calendar.</span></p>
          <div aria-hidden className="mt-8 rounded-2xl bg-white p-4 text-ink">
            {ROWS.map((row, r) => (
              <div key={row} className="mt-1.5 flex items-center gap-3 first:mt-0">
                <ChannelMark channel={row} className="size-9" />
                <div className="relative grid h-11 flex-1 grid-cols-6 gap-1">
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} className={`grid place-items-center rounded-lg ${r > 0 && i >= 2 && i <= 4 ? "bg-tint text-direct" : "bg-muted"}`}>{r > 0 && i >= 2 && i <= 4 && <Lock className="size-3.5" />}</span>
                  ))}
                  {r === 0 && <span className="absolute inset-y-1 left-[33.6%] flex w-[49%] items-center rounded-lg bg-airbnb px-2 text-xs font-semibold text-white">Asha · 3 nights</span>}
                </div>
                <span className="sr-only">{CHANNEL_NAME[row]}</span>
              </div>
            ))}
          </div>
          <p aria-hidden className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-3.5 text-sm font-semibold text-ink">
            <span className="grid size-9 place-items-center rounded-full bg-direct text-white"><Check className="size-5" /></span>Booking email read. Calendar links updated.
          </p>
        </div>
        <p className="relative text-white/65">Set up free. Your first property is free for a month.</p>
      </aside>
      <main className="wash flex flex-col items-center justify-center p-5 sm:p-10">
        <Link href="/" aria-label="Occupi home" className="mb-8 lg:hidden">
          <Wordmark />
        </Link>
        <div className="card lift w-full max-w-md p-6 sm:p-9">{children}</div>
      </main>
    </div>
  );
}
