import { Globe, Phone } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PRIMARY_CTA, SECONDARY_CTA } from "./cta";

/* The shared pieces of the public pages: headings with a serif accent, the inner-page hero and channel marks. */

export function SectionTitle({ eyebrow, title, accent, children, id, center = true, className }: { eyebrow?: string; title: string; accent?: string; children?: ReactNode; id?: string; center?: boolean; className?: string }) {
  return (
    <div className={cn(center && "mx-auto text-center", "max-w-3xl", className)}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={id} className="mt-3 text-[2rem] sm:text-5xl">
        {title} {accent && <span className="accent">{accent}</span>}
      </h2>
      {children && <p className={cn("mt-4 text-lg text-muted-foreground", center && "mx-auto max-w-2xl")}>{children}</p>}
    </div>
  );
}

export function PageHero({ pill, icon, title, accent, intro, primary = { href: "/signin?new=1", label: "Get started" }, secondary, children }: {
  pill: string; icon?: ReactNode; title: string; accent?: string; intro?: string;
  primary?: { href: string; label: string } | null; secondary?: { href: string; label: string }; children?: ReactNode;
}) {
  return (
    <section className="wash">
      <div className="wrap pt-12 pb-14 text-center sm:pt-20 sm:pb-20">
        <p className="inline-flex items-center gap-2 rounded-full bg-tint px-4 py-2 text-sm font-semibold text-direct">{icon}{pill}</p>
        <h1 className="mx-auto mt-5 max-w-[20ch] text-[2.5rem] leading-[1.06] sm:text-6xl lg:text-[4.25rem]">
          {title} {accent && <span className="accent">{accent}</span>}
        </h1>
        {intro && <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground sm:text-xl">{intro}</p>}
        {(primary || secondary) && (
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {primary && <Link href={primary.href} className={PRIMARY_CTA}>{primary.label}</Link>}
            {secondary && <Link href={secondary.href} className={SECONDARY_CTA}>{secondary.label}</Link>}
          </div>
        )}
        {children && <div className="mt-12 text-left sm:mt-16">{children}</div>}
      </div>
    </section>
  );
}

export type Channel = "airbnb" | "booking" | "agoda" | "site" | "phone";

export const CHANNEL_NAME: Record<Channel, string> = { airbnb: "Airbnb", booking: "Booking.com", agoda: "Agoda", site: "Your website", phone: "Walk-in" };

/** A lettered tile per source in its own colour (not the companies' logos). */
export function ChannelMark({ channel, className = "size-11" }: { channel: Channel; className?: string }) {
  const tone = { airbnb: "text-airbnb", booking: "text-booking", agoda: "text-agoda", site: "text-direct", phone: "text-ink" }[channel];
  return (
    <span aria-hidden className={cn("@container grid shrink-0 place-items-center rounded-xl border border-border bg-white font-bold", tone, className)}>
      {channel === "airbnb" && <span className="text-[58cqw] leading-none">a</span>}
      {channel === "booking" && <span className="text-[56cqw] leading-none">B.</span>}
      {channel === "agoda" && <span className="text-[40cqw] leading-none">ag</span>}
      {channel === "site" && <Globe className="size-[52cqw]" />}
      {channel === "phone" && <Phone className="size-[48cqw]" />}
    </span>
  );
}

export type SceneKind = "beach" | "hills" | "lake" | "garden";

/** Small flat drawings of sample homes, standing in for photos. */
export function HomeScene({ kind, className }: { kind: SceneKind; className?: string }) {
  const sky = { beach: "#bfe3ef", hills: "#d3e1fb", lake: "#cbe7f3", garden: "#dcefdc" }[kind];
  return (
    <svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" className={cn("block", className)} aria-hidden>
      <rect width="120" height="80" fill={sky} />
      <circle cx="96" cy="18" r="8" fill="#f6b31a" />
      {kind === "beach" && <><path d="M0 52h120v28H0z" fill="#4f9bb0" /><path d="M0 62c25-6 50-2 75-1s30 1 45-3v22H0z" fill="#ecd7a8" /></>}
      {kind === "hills" && <><path d="M0 58 28 24l24 26 20-20 48 40v10H0z" fill="#8aa6d8" /><path d="M20 34l8-10 8 9-5-2-3 3-3-3z" fill="#fff" /><path d="M0 62c30-8 70 6 120-4v22H0z" fill="#4c7a5a" /></>}
      {kind === "lake" && <><path d="M0 46c20-14 45-10 60-4s40-2 60-12v20H0z" fill="#7fa694" /><path d="M0 50h120v30H0z" fill="#5d9fc4" /><path d="M14 62h26M70 68h30M50 58h14" stroke="#cbe7f3" strokeWidth="2" strokeLinecap="round" /></>}
      {kind === "garden" && <><path d="M0 56c30-10 80-10 120 0v24H0z" fill="#79ab6b" /><circle cx="18" cy="48" r="12" fill="#4d8a55" /><circle cx="102" cy="50" r="10" fill="#4d8a55" /></>}
      <path d="M38 44 60 28l22 16z" fill={kind === "hills" ? "#7a3f2c" : "#a4472e"} />
      <path d="M43 43h34v23H43z" fill="#fdfaf3" />
      <path d="M55 66V54a5 5 0 0 1 10 0v12z" fill="#1e55d6" />
      <path d="M47 48h5v6h-5zM68 48h5v6h-5z" fill="#2f6f86" />
    </svg>
  );
}
