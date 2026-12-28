import Link from "next/link";

export function Story() {
  return (
    <section aria-labelledby="story-title" className="bg-mist">
      <div className="wrap grid gap-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.2fr]">
        <h2 id="story-title" className="text-3xl sm:text-[2.75rem]">Built for running real homes</h2>
        <div className="max-w-xl space-y-4 text-lg leading-relaxed">
          <p>Occupi started inside a homestay business in Indore. The calendar, the booking emails and the booking site were first built to run its own stays.</p>
          <p>Occupi is that system rebuilt so any host can use it, with each host&apos;s guests and bookings kept apart from everyone else&apos;s.</p>
          <Link href="/about" className="link inline-block">Read about Occupi</Link>
        </div>
      </div>
    </section>
  );
}
