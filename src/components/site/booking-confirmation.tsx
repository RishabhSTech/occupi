/** The guest's page for their own booking, laid out like the LKHS confirmation page. */
import type { EmailHost, EmailStay } from "@/lib/email/guest";
import { textOn } from "@/lib/email/layout";

export type ConfirmationStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const day = (date: Date) => date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const HEADLINES: Record<ConfirmationStatus, { title: string; line: string }> = {
  PENDING: { title: "We've got your request.", line: "We'll get in touch to confirm your stay." },
  CONFIRMED: { title: "Your stay is confirmed.", line: "Here are the details." },
  COMPLETED: { title: "Thank you for staying.", line: "Here's a record of your stay." },
  CANCELLED: { title: "This booking is cancelled.", line: "Here's a record of what was cancelled." },
  NO_SHOW: { title: "This booking is closed.", line: "Here's a record of it." },
};

function Detail({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-widest text-neutral-500 uppercase">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-neutral-900">
        {value}
        {sub && <span className="mt-0.5 block text-xs font-normal text-neutral-500">{sub}</span>}
      </dd>
    </div>
  );
}

function Block({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="text-xs font-semibold tracking-widest text-neutral-500 uppercase">{title}</p>
      <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-neutral-900">{text}</p>
    </div>
  );
}

/** What a guest who is about to stay, or is staying, needs. Left out once the stay has ended. */
export type StayDetails = { wifiName: string; wifiPassword: string; arrivalNote: string; houseRules: string; checkinHref: string; idsDone: number };

export function BookingConfirmation({ stay, host, status, details }: { stay: EmailStay; host: EmailHost; status: ConfirmationStatus; details?: StayDetails }) {
  const first = stay.guestName.trim().split(/\s+/)[0] || "there";
  const heading = HEADLINES[status];
  const balance = Math.max(0, stay.total - stay.advancePaid);
  const booked = status === "CONFIRMED" || status === "COMPLETED";
  const digits = host.whatsapp.replace(/\D/g, "");
  const filled = { backgroundColor: host.color, color: textOn(host.color) };
  const outline = "rounded-lg border border-neutral-300 bg-white px-5 py-3 text-sm font-semibold text-neutral-900";

  return (
    <main className="min-h-dvh bg-neutral-100 px-4 py-8 text-neutral-900 sm:py-12">
      <div className="mx-auto w-full max-w-2xl">
        <p className="text-center text-lg font-bold">{host.name}</p>
        <h1 className="mt-6 text-center text-3xl font-semibold tracking-tight">{heading.title}</h1>
        <p className="mt-2 text-center text-neutral-600">
          Thanks, {first}. {heading.line}
        </p>

        <div className="mt-8 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
          <div className="h-1" style={{ backgroundColor: host.color }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {stay.photoUrl && <img src={stay.photoUrl} alt={stay.propertyName} className="aspect-[16/7] w-full object-cover" />}
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold">{stay.propertyName}</h2>
                {stay.place && <p className="mt-1 text-sm text-neutral-500">{stay.place}</p>}
              </div>
              <div className="rounded-lg bg-neutral-100 px-4 py-2 text-right">
                <p className="text-xs font-semibold tracking-widest text-neutral-500 uppercase">Booking ID</p>
                <p className="font-mono text-sm font-medium">{stay.code}</p>
              </div>
            </div>

            <dl className="mt-6 grid gap-5 border-t border-neutral-200 pt-6 sm:grid-cols-2">
              <Detail label="Dates" value={`${day(stay.checkIn)} to ${day(stay.checkOut)}`} sub={count(stay.nights, "night", "nights")} />
              <Detail label="Guests" value={`${count(stay.adults, "adult", "adults")}${stay.children ? `, ${count(stay.children, "child", "children")}` : ""}`} />
              <Detail label="Booked by" value={stay.guestName} />
              {stay.showMoney && stay.total > 0 && (
                <Detail
                  label="Payment"
                  value={inr.format(Math.round(stay.total))}
                  sub={stay.advancePaid > 0 ? (balance > 0 ? `${inr.format(Math.round(stay.advancePaid))} received, ${inr.format(Math.round(balance))} to pay` : "Paid in full") : undefined}
                />
              )}
              <Detail label="Check-in" value={stay.checkInFrom ? `From ${stay.checkInFrom} on ${day(stay.checkIn)}` : day(stay.checkIn)} sub={stay.checkOutBy ? `Checkout by ${stay.checkOutBy}` : undefined} />
              {/* The exact address is only for a guest whose stay is confirmed. */}
              {booked && stay.address && <Detail label="Address" value={stay.address} />}
            </dl>

            {details && (
              <div className="mt-6 space-y-6 border-t border-neutral-200 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 p-4">
                  <div>
                    <p className="text-sm font-semibold">Web check-in</p>
                    <p className="text-sm text-neutral-600">{details.idsDone >= stay.adults ? "All done. Your host has every ID." : `${details.idsDone} of ${count(stay.adults, "adult's ID", "adults' IDs")} received`}</p>
                  </div>
                  <a href={details.checkinHref} className="rounded-lg px-5 py-3 text-sm font-semibold" style={filled}>
                    {details.idsDone >= stay.adults ? "View" : "Check in now"}
                  </a>
                </div>
                {details.arrivalNote && <Block title="How to get in" text={details.arrivalNote} />}
                {(details.wifiName || details.wifiPassword) && (
                  <dl className="grid gap-5 sm:grid-cols-2">
                    {details.wifiName && <Detail label="Wi-Fi" value={details.wifiName} />}
                    {details.wifiPassword && <Detail label="Wi-Fi password" value={details.wifiPassword} />}
                  </dl>
                )}
                {details.houseRules && <Block title="House rules" text={details.houseRules} />}
              </div>
            )}

            <p className="mt-6 rounded-lg bg-neutral-100 p-4 text-sm leading-relaxed text-neutral-600">
              Questions about your stay? Get in touch with {host.name}
              {host.phone ? ` on ${host.phone}` : ""}
              {host.email ? `${host.phone ? " or" : " at"} ${host.email}` : ""}.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {host.phone && (
                <a href={`tel:${host.phone.replace(/[^\d+]/g, "")}`} className="rounded-lg px-5 py-3 text-center text-sm font-semibold" style={filled}>
                  Call
                </a>
              )}
              {digits && (
                <a href={`https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`} className={`${outline} text-center`}>
                  WhatsApp
                </a>
              )}
              <a href={host.siteUrl} className={`${outline} text-center`}>
                See our homes
              </a>
            </div>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-neutral-500">Booking page by Occupi</p>
      </div>
    </main>
  );
}
