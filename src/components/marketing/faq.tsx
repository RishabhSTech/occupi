import { Plus } from "lucide-react";
import { DIRECT_PRICE_PAISE, PRO_PRICE_PAISE, rupees } from "@/lib/billing/plans";
import { SectionTitle } from "./kit";

export type Question = [question: string, answer: string];

export const GENERAL_QUESTIONS: Question[] = [
  ["Does Occupi connect to Airbnb or Booking.com directly?", "No. It uses calendar (iCal) links to close dates both ways, and on Pro it also reads the confirmation emails you already get. Those sites read the links on their own schedule, so a night can take a few hours to close there."],
  ["Which of my emails does it read?", "On Pro, only mail from Airbnb, Booking.com and Agoda in the inbox you connect. The text of those emails is sent to an AI model (Claude, by Anthropic) to pick out names, dates and amounts."],
  ["What if it reads an email wrong?", "When it is not sure, it does not touch your calendar. The email waits in a list with the reason, and you decide."],
  ["Do guests pay online on my booking site?", "Not yet. Guests send a request for their dates, and you confirm it and collect the money yourself, so all of it goes to you."],
  ["What do you charge on direct bookings?", "Nothing. There is no commission."],
  ["What does it cost?", `Direct is ${rupees(DIRECT_PRICE_PAISE)} and Pro is ${rupees(PRO_PRICE_PAISE)}, plus GST, a month for each live property. Pro adds the booking inbox and suggested prices. Your first property is free for its first month.`],
  ["Do I pay before I can try it?", "No. Setting up and saving drafts costs nothing, and your first property is free for a month from the day you put it live."],
  ["What happens when the free month ends?", "Ask to pay from your billing page. Nothing is charged by itself. With no payment 7 days after the month ends, the property is hidden from your public site until you pay."],
  ["What happens if I stop paying?", "Nothing is deleted. Your properties are hidden from your public site, while their calendars and bookings keep working."],
  ["How do I pay?", "Ask from your billing page. Our team confirms your payment and you get a GST invoice. There is no online checkout yet."],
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
