const STEPS = [
  { n: "1", title: "Email creates the booking", body: "Connect the inbox your Airbnb, Booking.com and Agoda confirmations go to. Occupi reads each one and adds the booking to your calendar." },
  { n: "2", title: "Dates block everywhere", body: "Occupi shares an iCal link for every unit and reads the links of other channels, so a booked night closes on the rest." },
  { n: "3", title: "Your site takes direct bookings", body: "Every host gets a branded booking site. Guests send an enquiry or pick dates, and you keep everything they pay." },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="mx-auto max-w-6xl px-4 py-10">
      <h2 id="how-title" className="text-center text-2xl font-semibold sm:text-3xl">How it works</h2>
      <ol className="mt-8 grid gap-4 md:grid-cols-3">
        {STEPS.map((s) => (
          <li key={s.n} className="rounded-2xl border border-border bg-card p-5">
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-accent text-sm font-semibold">{s.n}</span>
            <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
