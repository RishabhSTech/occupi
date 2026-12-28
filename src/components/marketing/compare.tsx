const WITHOUT = ["Checking three apps to see what is booked", "Blocking dates by hand on every channel", "Paying a commission on every repeat guest", "Bookings and enquiries in your phone and inbox"];
const WITH = ["One calendar and a Today screen", "Dates closed on other channels through iCal", "A booking site of your own with no commission", "Confirmation emails turned into bookings"];

export function Compare() {
  return (
    <section aria-labelledby="cmp-title" className="mx-auto max-w-5xl px-4 py-10">
      <h2 id="cmp-title" className="text-center text-2xl font-semibold sm:text-3xl">Hosting the hard way, or the calm way</h2>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h3 className="font-semibold text-muted-foreground">Without Occupi</h3>
          <ul className="mt-3 flex flex-col gap-2 text-sm">{WITHOUT.map((t) => <li key={t} className="flex gap-2"><span aria-hidden>✕</span>{t}</li>)}</ul>
        </div>
        <div className="rounded-2xl border-2 border-primary bg-card p-5">
          <h3 className="font-semibold text-primary">With Occupi</h3>
          <ul className="mt-3 flex flex-col gap-2 text-sm">{WITH.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-primary">✓</span>{t}</li>)}</ul>
        </div>
      </div>
    </section>
  );
}
