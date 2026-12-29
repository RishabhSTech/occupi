const QA: [string, string][] = [
  ["Does Occupi connect to Airbnb or Booking.com directly?", "No. It reads the confirmation emails you already receive and uses iCal calendar links to block dates. There is no channel-manager connection."],
  ["How fast do dates update?", "Occupi checks your inbox about every 5 minutes and reads other sites' calendar links about every 20 minutes. Those sites read your link on their own schedule, which can take a few hours."],
  ["Do guests pay online on my booking site?", "Not yet. Guests send an enquiry or request dates and you collect payment yourself."],
  ["What do you charge on direct bookings?", "Nothing. There is no commission."],
  ["Do I pay before I can try it?", "You can set up your account and save your property without paying. You pay when you put it live."],
  ["What happens if I stop paying?", "Nothing is deleted. Your properties are hidden from your public site, and their calendars and bookings keep working."],
  ["How do I pay?", "Ask from your billing page. Our team confirms your payment, lets your property go live and sends a GST invoice."],
];

export function Faq({ items = QA, title = "Questions hosts ask" }: { items?: [string, string][]; title?: string }) {
  return (
    <section aria-labelledby="faq-title" className="mx-auto max-w-3xl px-4 py-16">
      <h2 id="faq-title" className="text-3xl sm:text-4xl">{title}</h2>
      <div className="mt-6">
        {items.map(([q, a]) => (
          <details key={q} className="border-b border-border">
            <summary className="flex min-h-14 cursor-pointer items-center py-2 font-semibold">{q}</summary>
            <p className="pb-4 text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
