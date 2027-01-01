import { rupees, type Tier, TIERS } from "@/lib/billing/plans";

const ABOUT: Record<Tier, string> = {
  DIRECT: "Booking site, calendar links, guest emails, check-in and your books.",
  PRO: "Everything in Direct, plus your booking inbox read by AI and suggested prices.",
};

/** The plan choice on the sign-up screen. */
export function PlanPicker({ value, onChange }: { value: Tier; onChange: (tier: Tier) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">Your plan</legend>
      {(["DIRECT", "PRO"] as const).map((tier) => (
        <label key={tier} className={`flex cursor-pointer items-start gap-4 rounded-2xl border-2 p-4 ${value === tier ? "border-primary bg-primary/5" : "border-border bg-white"}`}>
          <input type="radio" name="plan" value={tier} checked={value === tier} onChange={() => onChange(tier)} className="mt-1 size-4 accent-primary" />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline justify-between gap-2">
              <b>{TIERS[tier].name}</b>
              <span className="text-sm font-semibold tabular-nums">{rupees(TIERS[tier].pricePaise)} + GST</span>
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">{ABOUT[tier]}</span>
          </span>
        </label>
      ))}
      <p className="text-sm text-muted-foreground">A month for each live home. Your first home&rsquo;s first month is free on either plan.</p>
    </fieldset>
  );
}
