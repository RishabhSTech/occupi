const QA = [
  ["Does Occupi connect to Airbnb or Booking.com directly?", "No. We read the confirmation emails you already receive and use iCal calendar links to block dates both ways. There is no channel-manager connection."],
  ["Do guests pay online on my booking site?", "Not yet. Guests send an enquiry or request dates and you collect payment yourself, so every rupee goes straight to you."],
  ["What do you charge on direct bookings?", "Nothing. There is no commission, on any plan."],
  ["Do I need a card to start?", "No. The Free plan has no card and no time limit."],
  ["What happens if I go back to Free?", "Nothing is deleted. Properties above the Free limit are locked: hidden from your public site, with their calendars and bookings still working."],
  ["How do I pay for Pro?", "Tell us from your billing page. Our team confirms your payment and switches you to Pro, and you get a GST invoice."],
];

export function Faq() {
  return (
    <section aria-labelledby="faq-title" className="mx-auto max-w-3xl px-4 py-10">
      <h2 id="faq-title" className="text-center text-2xl font-semibold sm:text-3xl">Questions</h2>
      <div className="mt-6 flex flex-col gap-2">
        {QA.map(([q, a]) => (
          <details key={q} className="rounded-xl border border-border bg-card p-4">
            <summary className="min-h-11 cursor-pointer font-medium leading-[2.75rem]">{q}</summary>
            <p className="pb-2 text-sm text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
