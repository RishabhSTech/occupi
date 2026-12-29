import Link from "next/link";

export function Story() {
  return (
    <section aria-labelledby="story-title" className="bg-tint">
      <div className="wrap grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <p className="eyebrow">Why Occupi?</p>
          <h2 id="story-title" className="mt-3 text-[2rem] sm:text-[2.75rem]">Built from a homestay <span className="accent">in Indore</span></h2>
          <p className="mt-3 max-w-md text-muted-foreground">Bookings were in too many places, so we built one tool for calendar, emails and direct bookings.</p>
          <Link href="/about" className="btn btn-cta btn-lg mt-6">Read our story</Link>
        </div>
        <p><b className="block text-6xl tracking-tight">0%</b><span className="text-muted-foreground">commission on bookings from your own site</span></p>
        <p><b className="block text-6xl tracking-tight">1</b><span className="text-muted-foreground">calendar for every home, room and booking source</span></p>
      </div>
    </section>
  );
}
