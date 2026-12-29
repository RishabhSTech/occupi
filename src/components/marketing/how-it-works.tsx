const STEPS = [
  { title: "Add your stay", body: "Name it, set a nightly price, add photos. Your booking page is live in one sitting.", sample: ["Sample Villa, Coorg", "Sleeps 6, 3 bedrooms", "Rs 6,500 a night"] },
  { title: "Connect your booking inbox", body: "Occupi checks it about every 5 minutes and turns confirmation emails into bookings.", sample: ["From: Airbnb", "Reservation confirmed", "Added: Priya, 2 nights"] },
  { title: "Share your own link", body: "Put it on WhatsApp, Instagram and a QR code at the door. Guests come to you directly.", sample: ["sample-villa.occupi.app", "Guest asks: 14 to 16 March", "You confirm and collect"] },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="mx-auto max-w-6xl px-4 py-16">
      <h2 id="how-title" className="text-3xl sm:text-4xl">Three steps, then it runs itself</h2>
      <ol className="mt-8 grid gap-x-8 gap-y-10 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="border-t-4 border-primary pt-4">
            <h3 className="text-xl font-semibold">{i + 1}. {s.title}</h3>
            <p className="mt-2 text-muted-foreground">{s.body}</p>
            <ul aria-label="Example" className="mt-4 rounded-xl bg-muted p-4 text-sm">{s.sample.map((l) => <li key={l} className="py-1">{l}</li>)}</ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
