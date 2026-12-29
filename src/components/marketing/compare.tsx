const ROWS = [
  ["Open three apps to see who is coming tonight", "One Today screen with arrivals and departures"],
  ["Block dates by hand on every site", "Calendar links close them for you"],
  ["Copy bookings from email into a diary", "Confirmation emails become bookings"],
  ["Pay a commission on every returning guest", "They book on your page and you keep it all"],
  ["Phone bookings live in your memory", "Add them in seconds and the dates close"],
];

export function Compare() {
  return (
    <section aria-labelledby="cmp-title" className="bg-muted">
      <div className="mx-auto max-w-5xl px-4 py-16">
        <h2 id="cmp-title" className="text-3xl sm:text-4xl">What changes on a busy weekend</h2>
        <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-sm sm:text-base">
            <thead><tr className="border-b border-border text-left"><th scope="col" className="w-1/2 p-4 text-muted-foreground">Today</th><th scope="col" className="p-4 text-primary">With Occupi</th></tr></thead>
            <tbody>{ROWS.map(([a, b]) => <tr key={a} className="border-b border-border align-top last:border-0"><td className="p-4 text-muted-foreground">{a}</td><td className="p-4 font-medium">{b}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
