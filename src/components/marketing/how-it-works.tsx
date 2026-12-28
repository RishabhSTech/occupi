import Link from "next/link";

const STEPS = [
  { title: "Add your homes", body: "Sign in with a code sent to your email, name your business and add a home with a nightly price. You see whether your booking site address is free as you type it.", help: "/help/publish-your-property", more: "Publishing a home" },
  { title: "Connect your booking inbox", body: "Give Occupi the mailbox your Airbnb, Booking.com and Agoda emails arrive in, using an app password. It searches that inbox for mail from those three only.", help: "/help/connect-booking-email", more: "Connecting your email" },
  { title: "Swap calendar links", body: "Paste each site's calendar link into Occupi, and Occupi's link back into the site. From then on a booked night closes on the others.", help: "/help/sync-calendars", more: "Linking calendars" },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="wrap py-16 sm:py-24">
      <h2 id="how-title" className="text-3xl sm:text-[2.75rem]">Three things to set up, once</h2>
      <ol className="mt-10 grid gap-10 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="border-t-[3px] border-primary pt-5">
            <h3 className="text-2xl">
              <span className="mr-2 text-primary tabular-nums">{i + 1}.</span>
              {s.title}
            </h3>
            <p className="mt-3 text-muted-foreground">{s.body}</p>
            <Link href={s.help} className="link mt-3 inline-block">{s.more}</Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
