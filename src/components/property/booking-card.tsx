"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/property/date-range-picker";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

type Quote = { available: boolean; nightCount: number; subtotal: number; averageNightlyRate: number; cleaningFee: number; discount: number; taxes: number; total: number };

const field = "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The sticky card of the property page: live price for the chosen dates, then a short request-to-book form. */
export type BookingProps = {
  propertySlug: string; propertyName: string; basePrice: number; maxGuests: number; apiBase?: string;
  /** Dates the guest already chose on the home page. */
  initialCheckIn?: string; initialCheckOut?: string; initialGuests?: number;
  /** A sample home in the owner's preview: a request is not sent. */
  sample?: boolean;
};

export function BookingCard({ propertySlug, propertyName, basePrice, maxGuests, apiBase = "", initialCheckIn = "", initialCheckOut = "", initialGuests, sample = false, className }: BookingProps & { className?: string }) {
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(Math.min(initialGuests ?? 2, maxGuests));
  const [result, setResult] = useState<{ key: string; quote: Quote | null; error: string | null } | null>(null);
  const [asking, setAsking] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const ready = Boolean(checkIn && checkOut && checkOut > checkIn);
  const key = `${checkIn}|${checkOut}|${guests}`;

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ property: propertySlug, checkIn, checkOut, guests: String(guests) });
    fetch(`${apiBase}/api/public/quote?${params}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(res.status === 429 ? "Too many requests. Try again in a minute." : "Could not price those dates.");
        setResult({ key, quote: (await res.json()).quote, error: null });
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setResult({ key, quote: null, error: err.message });
      });
    return () => controller.abort();
  }, [apiBase, propertySlug, checkIn, checkOut, guests, ready, key]);

  const current = ready && result?.key === key ? result : null;
  const quote = current?.quote ?? null;
  const error = current?.error ?? null;
  const loading = ready && !current;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sample) return setFormError("This is a sample home, so the request is not sent.");
    const form = new FormData(event.currentTarget);
    setSending(true);
    setFormError(null);
    try {
      const res = await fetch(`${apiBase}/api/public/enquiry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertySlug, checkIn, checkOut, guests,
          name: form.get("name"), phone: form.get("phone"), email: form.get("email"), message: form.get("message"), website: form.get("website"),
        }),
      }).catch(() => null);
      if (!res) throw new Error("No connection. Check your internet and send again.");
      if (!res.ok) {
        throw new Error(
          res.status === 429 ? "Too many requests. Please try again later."
            : res.status === 404 ? "This home is not taking requests right now."
              : "Check your name, phone number and email, then send again.",
        );
      }
      setSent(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSending(false);
    }
  }

  const canAsk = Boolean(quote?.available && !loading);

  return (
    <div className={cn("rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-16px_rgba(0,0,0,0.12)]", className)}>
      <div className="flex items-baseline gap-1.5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={quote?.averageNightlyRate ?? basePrice}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: 0.18 }}
            className="text-2xl leading-none font-semibold tracking-[-0.02em] text-foreground tabular-nums"
          >
            {formatINR(quote?.averageNightlyRate ?? basePrice)}
          </motion.span>
        </AnimatePresence>
        <span className="text-sm text-muted-foreground">/ night</span>
      </div>

      {sent ? (
        <div className="mt-5 flex flex-col items-center gap-2 py-6 text-center" role="status">
          <CheckCircle2 className="size-8 text-primary" />
          <p className="font-heading text-lg text-foreground">Request sent</p>
          <p className="text-sm text-muted-foreground">The host will contact you on the number you gave. Nothing has been charged.</p>
        </div>
      ) : (
        <>
          <div className="mt-4 space-y-2">
            <DateRangePicker
              propertySlug={propertySlug}
              apiBase={apiBase}
              checkIn={checkIn}
              checkOut={checkOut}
              onChange={(next) => {
                setCheckIn(next.checkIn);
                setCheckOut(next.checkOut);
                setAsking(false);
              }}
            />
            <label className="flex items-center gap-2.5 rounded-lg border border-input bg-background px-3 py-2.5">
              <Users className="size-4 shrink-0 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Guests</span>
              <select value={guests} onChange={(e) => setGuests(Number(e.target.value))} className="ml-auto cursor-pointer bg-transparent text-sm font-medium text-foreground outline-none">
                {Array.from({ length: maxGuests }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>

          {error && <Alert>{error}</Alert>}
          {quote && !quote.available && !loading && <Alert>Those dates are already booked. Try shifting by a day or two.</Alert>}

          <AnimatePresence initial={false}>
            {quote?.available && (
              <motion.dl
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="mt-4 space-y-2 overflow-hidden text-sm"
              >
                <Row label={`${formatINR(quote.averageNightlyRate)} × ${quote.nightCount} ${quote.nightCount === 1 ? "night" : "nights"}`} value={formatINR(quote.subtotal)} />
                {quote.discount > 0 && <Row label="Long-stay discount" value={`− ${formatINR(quote.discount)}`} accent />}
                {quote.cleaningFee > 0 && <Row label="Cleaning fee" value={formatINR(quote.cleaningFee)} />}
                {quote.taxes > 0 && <Row label="Taxes" value={formatINR(quote.taxes)} />}
                <div className="flex items-baseline justify-between border-t border-border pt-3 text-base">
                  <dt className="font-medium text-foreground">Total</dt>
                  <dd className="text-base font-semibold text-foreground tabular-nums">{formatINR(quote.total)}</dd>
                </div>
              </motion.dl>
            )}
          </AnimatePresence>

          {asking && canAsk ? (
            <form onSubmit={submit} className="mt-4 space-y-2">
              <input name="name" required maxLength={80} placeholder="Your name" autoComplete="name" className={field} />
              <input name="phone" required type="tel" maxLength={20} pattern="[0-9+\(\)\.\- ]{7,20}" title="At least 7 digits. Spaces, + and - are fine." placeholder="Phone (WhatsApp)" autoComplete="tel" className={field} />
              <input name="email" type="email" maxLength={120} placeholder="Email (optional)" autoComplete="email" className={field} />
              <textarea name="message" maxLength={1000} rows={3} placeholder={`Anything the host should know about your stay at ${propertyName}?`} className={field} />
              {/* Honeypot: people never see or fill this; bots do. */}
              <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
              <p className="text-xs text-muted-foreground">Your details are sent to the host so they can answer you.</p>
              {formError && <Alert>{formError}</Alert>}
              <Button size="lg" className="w-full" type="submit" disabled={sending}>
                {sending && <Loader2 className="animate-spin" />}
                Send request
              </Button>
            </form>
          ) : (
            <Button size="lg" className="mt-4 w-full" disabled={!canAsk} onClick={() => setAsking(true)}>
              {loading && <Loader2 className="animate-spin" />}
              {!checkIn || !checkOut ? "Select your dates" : "Request to book"}
            </Button>
          )}
          <p className="mt-2.5 text-center text-xs text-muted-foreground">You won&apos;t be charged yet. The host confirms with you directly.</p>
        </>
      )}
    </div>
  );
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-destructive/8 p-2.5 text-xs text-destructive">
      <AlertCircle className="mt-px size-3.5 shrink-0" />
      {children}
    </p>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={accent ? "text-brand-azure" : "text-foreground"}>{value}</dd>
    </div>
  );
}
