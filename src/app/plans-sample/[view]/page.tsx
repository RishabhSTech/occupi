import { notFound } from "next/navigation";
import AuthLayout from "@/app/(auth)/layout";
import { StartWizard } from "@/app/(auth)/start/wizard";
import { BillingView } from "@/app/admin/billing/billing-view";
import { ProOnly } from "@/components/billing/pro-only";
import { limitsFor, type Tier } from "@/lib/billing/plans";

/* Sample screens with made-up data, for pictures only. Never merge this branch. */

const endsAt = new Date("2027-02-01T06:00:00Z");
const hiddenFrom = new Date("2027-02-08T06:00:00Z");

const billing = (tier: Tier) => ({
  plan: "PRO" as const, status: "ACTIVE" as const, tier, periodEnd: endsAt, lockedProperties: 0,
  freeMonth: { state: "running" as const, endsAt, hiddenFrom },
  limits: limitsFor(tier, 1),
  usage: { properties: 1, teamMembers: 2, emailsThisMonth: tier === "PRO" ? 38 : 0 },
  invoices: [],
});

export default async function Sample({ params }: { params: Promise<{ view: string }> }) {
  const { view } = await params;
  if (view === "signup") return <AuthLayout><StartWizard /></AuthLayout>;
  if (view === "direct" || view === "pro") {
    return (
      <div className="oc-theme oc-app min-h-screen p-4 sm:p-6">
        <BillingView s={billing(view === "pro" ? "PRO" : "DIRECT")} canUpgrade />
      </div>
    );
  }
  if (view === "locked") {
    return (
      <div className="oc-theme oc-app min-h-screen space-y-6 p-4 sm:p-8">
        <p className="text-sm font-semibold text-muted-foreground">What a Direct host sees in place of each Pro feature</p>
        <div className="mx-auto max-w-2xl space-y-4">
          <p className="font-semibold">Connect Airbnb and others</p>
          <ProOnly title="Booking inbox">
            Pro reads the confirmation emails from Airbnb, Booking.com and Agoda and puts those bookings on your calendar. Your calendar links below keep working on Direct.
          </ProOnly>
          <p className="pt-4 font-semibold">Pricing, Suggested prices tab</p>
          <ProOnly title="Suggested prices">
            A price for each free night with its reason: weekends, holidays, gaps and last-minute dates. Nothing changes until you tap Use.
          </ProOnly>
        </div>
      </div>
    );
  }
  notFound();
}
