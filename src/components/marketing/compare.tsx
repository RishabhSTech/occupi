const ROWS = [
  ["An Airbnb booking comes in", "You copy the dates and the guest's name into a sheet or a notebook.", "The confirmation email becomes a stay on your calendar."],
  ["Those dates are still open elsewhere", "You log in to Booking.com and Agoda and block them by hand.", "Their calendar links read the booked nights and close them."],
  ["A guest cancels", "You have to remember to reopen the dates everywhere.", "The cancellation email frees the nights."],
  ["Two bookings want the same night", "You find out when the second guest writes.", "Occupi keeps the first, leaves it untouched and flags the clash."],
  ["A past guest wants to come back", "They book through the app again and you pay commission again.", "You send your own booking link. No commission."],
  ["You need to know who arrives today", "You scroll through email and WhatsApp.", "You open Today on your phone."],
];

export function Compare() {
  return (
    <section aria-labelledby="cmp-title" className="wrap py-16 sm:py-24">
      <div className="grid gap-4 lg:grid-cols-2 lg:items-end">
        <h2 id="cmp-title" className="text-3xl sm:text-[2.75rem]">What changes on an ordinary day</h2>
        <p className="max-w-lg text-lg text-muted-foreground">Running a few homes is mostly small chores that punish you when you miss one. These are the ones Occupi takes over.</p>
      </div>
      <div role="table" aria-label="Hosting by hand compared with Occupi" className="mt-10 border-t border-border">
        <div role="row" className="hidden gap-6 py-3 text-sm font-semibold md:grid md:grid-cols-[1.1fr_1fr_1fr]">
          <span role="columnheader" className="sr-only">Situation</span>
          <span role="columnheader" className="md:col-start-2">By hand</span>
          <span role="columnheader" className="text-primary">With Occupi</span>
        </div>
        {ROWS.map(([when, before, after]) => (
          <div role="row" key={when} className="grid gap-2 border-t border-border py-5 md:grid-cols-[1.1fr_1fr_1fr] md:gap-6">
            <span role="rowheader" className="font-heading text-xl font-semibold">{when}</span>
            <span role="cell" className="text-muted-foreground">
              <span className="font-semibold md:sr-only">By hand: </span>
              {before}
            </span>
            <span role="cell" className="font-medium">
              <span className="font-semibold text-primary md:sr-only">With Occupi: </span>
              {after}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
