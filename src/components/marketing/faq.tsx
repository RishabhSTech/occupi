import { Plus } from "lucide-react";

export type Question = [question: string, answer: string];

export const GENERAL_QUESTIONS: Question[] = [
  ["Does Occupi connect to Airbnb or Booking.com directly?", "No. It reads the confirmation emails you already get, and uses calendar (iCal) links to close dates both ways. Those sites read the links on their own schedule, so a night can take a few hours to close there."],
  ["Which of my emails does it read?", "Only mail from Airbnb, Booking.com and Agoda in the inbox you connect. The text of those emails is sent to an AI model (Claude, by Anthropic) to pick out names, dates and amounts."],
  ["What if it reads an email wrong?", "When it is not sure, it does not touch your calendar. The email waits in a list with the reason, and you decide."],
  ["Do guests pay online on my booking site?", "Not yet. Guests send a request for their dates, and you confirm it and collect the money yourself, so all of it goes to you."],
  ["What do you charge on direct bookings?", "Nothing. There is no commission on any plan."],
  ["Do I need a card to start?", "No. The Free plan has no card and no time limit."],
  ["What happens if I go back to Free?", "Nothing is deleted. Homes above the Free limit are hidden from your public site, while their calendars and bookings keep working."],
  ["How do I pay for Pro?", "Ask from your billing page. Our team confirms your payment, switches you to Pro and sends a GST invoice. There is no online checkout yet."],
];

export function Faq({ questions = GENERAL_QUESTIONS, title = "Questions hosts ask" }: { questions?: Question[]; title?: string }) {
  return (
    <section aria-labelledby="faq-title" className="wrap grid gap-8 py-16 sm:py-20 lg:grid-cols-[1fr_1.6fr]">
      <h2 id="faq-title" className="text-3xl sm:text-[2.75rem]">{title}</h2>
      <div className="border-b border-border">
        {questions.map(([q, a]) => (
          <details key={q} className="group border-t border-border">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
              {q}
              <Plus className="size-5 shrink-0 text-primary transition-transform group-open:rotate-45" aria-hidden />
            </summary>
            <p className="max-w-2xl pb-5 text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
