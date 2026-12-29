import { Plus } from "lucide-react";
import { FOUNDING_PRICE_PAISE, PRO_PRICE_PAISE, rupees } from "@/lib/billing/plans";
import { SectionTitle } from "./kit";

export type Question = [question: string, answer: string];

export const GENERAL_QUESTIONS: Question[] = [
  ["Does Occupi connect to Airbnb or Booking.com directly?", "No. It reads the confirmation emails you already get, and uses calendar (iCal) links to close dates both ways. Those sites read the links on their own schedule, so a night can take a few hours to close there."],
  ["Which of my emails does it read?", "Only mail from Airbnb, Booking.com and Agoda in the inbox you connect. The text of those emails is sent to an AI model (Claude, by Anthropic) to pick out names, dates and amounts."],
  ["What if it reads an email wrong?", "When it is not sure, it does not touch your calendar. The email waits in a list with the reason, and you decide."],
  ["Do guests pay online on my booking site?", "Not yet. Guests send a request for their dates, and you confirm it and collect the money yourself, so all of it goes to you."],
  ["What do you charge on direct bookings?", "Nothing. There is no commission."],
  ["What does it cost?", `${rupees(PRO_PRICE_PAISE)} plus GST a month for each live property. The first 100 hosts pay ${rupees(FOUNDING_PRICE_PAISE)} plus GST, locked for as long as they stay.`],
  ["Do I pay before I can try it?", "No. You can set up your account and save your property as a draft without paying. You pay when you put it live."],
  ["What happens if I stop paying?", "Nothing is deleted. Your properties are hidden from your public site, while their calendars and bookings keep working."],
  ["How do I pay?", "Ask from your billing page. Our team confirms your payment, then you can put the property live, and you get a GST invoice. There is no online checkout yet."],
];

export function Faq({ questions = GENERAL_QUESTIONS, title = "Frequently asked", accent = "questions" }: { questions?: Question[]; title?: string; accent?: string }) {
  return (
    <section aria-labelledby="faq-title" className="bg-tint">
      <div className="wrap py-16 sm:py-24">
        <SectionTitle id="faq-title" eyebrow="FAQ" title={title} accent={accent} />
        <div className="mx-auto mt-10 flex max-w-3xl flex-col gap-3">
          {questions.map(([q, a]) => (
            <details key={q} className="group rounded-2xl border border-border bg-white px-5">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[1.0625rem] font-bold [&::-webkit-details-marker]:hidden">
                {q}
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-direct group-open:bg-direct group-open:text-white"><Plus className="size-4 transition-transform group-open:rotate-45" /></span>
              </summary>
              <p className="pb-5 text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
