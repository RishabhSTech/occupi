import Link from "next/link";
import { ShowMeAroundButton } from "@/bo/components/admin/guided-tour";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { Panel } from "@/bo/components/admin/panel";
import { buttonVariants } from "@/bo/components/ui/button";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { SampleToggle } from "./sample-toggle";

const STEPS = [
  { href: "/platform/system", title: "Switch everything on", text: "System shows what is missing, such as email or your GST details." },
  { href: "/platform", title: "Check Home each morning", text: "Work down Needs you from the top." },
  { href: "/platform/money", title: "Record money as it arrives", text: "Press Record payment, type the bank or UPI reference. The invoice is made for you." },
  { href: "/platform/businesses", title: "Call hosts who are stuck", text: "Open a business to see which setup step they stopped at, with their email and phone." },
  { href: "/platform/money", title: "Send your accountant the invoices", text: "Download CSV on Money has every invoice with its GST split." },
];

const QUESTIONS = [
  { q: "How does the free first month work?", a: "A host's first home goes live without paying and is free for one month. Then you record their payment as usual. With no payment, it is hidden 7 days after the month ends." },
  { q: "A host paid me. What do I do?", a: "Press Record payment, choose the business, check the homes and months, and type the reference. The same reference is never counted twice." },
  { q: "A host has not renewed. What happens?", a: "Their homes stay live for 7 days after the end date. Then they are hidden until you record a payment. Nothing is deleted." },
  { q: "I want to let someone use it free.", a: "Open the business and press Give free access." },
  { q: "Can I see a host's bookings or guests?", a: "No. This panel shows plans and usage only." },
  { q: "What is sample data?", a: "Made-up businesses to practise on. It is never saved and never counts towards your numbers." },
];

export function HelpView({ sample, mine }: { sample: boolean; mine: { slug: string; name: string }[] }) {
  return (
    <AdminPage>
      <PageHeader title="How to use" description="Do these in order the first time." actions={<><SampleToggle on={sample} /><ShowMeAroundButton className={buttonVariants()} /></>} />

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
        <Panel flush>
          <ol className="divide-y divide-border">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex items-center gap-4 px-6 py-4">
                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{s.title}</span>
                  <span className="block text-sm text-muted-foreground">{s.text}</span>
                </span>
                <Link href={s.href} className={buttonVariants({ variant: "outline", size: "sm" })}>Open</Link>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="Common questions" flush>
          <div className="divide-y divide-border">
            {QUESTIONS.map((x) => (
              <details key={x.q} className="px-6 py-4">
                <summary className="cursor-pointer text-sm font-semibold">{x.q}</summary>
                <p className="mt-2 text-sm text-muted-foreground">{x.a}</p>
              </details>
            ))}
          </div>
        </Panel>
      </div>

      {/* The sidebar holds these on a wide screen; a phone finds them here. */}
      <div className="mt-6 flex flex-wrap gap-2 lg:hidden">
        {mine.map((o) => <a key={o.slug} href={`/s/${o.slug}/admin`} className={buttonVariants({ variant: "outline" })}>Open {o.name}</a>)}
        <SignOutButton className={buttonVariants({ variant: "outline" })} />
      </div>
    </AdminPage>
  );
}
