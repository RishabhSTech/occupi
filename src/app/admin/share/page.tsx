import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireMembership } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { formatINR } from "@/lib/format";
import { withTenant } from "@/lib/db/tenant";
import { referralLinkFor } from "@/lib/growth/referrals";
import { SAVINGS_PERCENT, savingsEstimate } from "@/lib/growth/savings";
import { qrSvg, siteUrlFor, whatsappShareText } from "@/lib/growth/share";
import { CopyButton } from "./copy-button";

export default async function SharePage() {
  const m = await requireMembership();
  const actor = { userId: m.userId, organizationId: m.organizationId, role: m.role };
  if (!can(m.role, "property:write")) {
    return (<><PageHeader title="Share" /><EmptyState message="Only owners and managers can share the site." /></>);
  }
  const org = await withTenant(actor, (tx) => tx.organization.findUniqueOrThrow({ where: { id: m.organizationId }, select: { slug: true, name: true } }));
  const url = siteUrlFor(org.slug);
  const [svg, referral, savings] = await Promise.all([qrSvg(url), referralLinkFor(actor), savingsEstimate(actor)]);
  const text = whatsappShareText(org.name, url);
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title="Share" description="Send guests to your own booking site and keep the whole amount." />
      <section aria-labelledby="link-title" className="on-deep grid gap-6 rounded-3xl bg-deep p-6 text-white sm:grid-cols-[1fr_auto] sm:p-8">
        <div className="min-w-0">
          <h2 id="link-title" className="text-2xl">Your booking link</h2>
          <p className="mt-3 text-xl font-semibold break-all text-marigold">{url.replace(/^https?:\/\//, "")}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <a className="btn btn-cta" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
            <span className="text-ink"><CopyButton text={url} label="Copy link" /></span>
          </div>
          <p className="mt-4 text-sm text-white/70">Print the code and keep it at the front desk for guests who want to come back.</p>
        </div>
        <div className="w-40 justify-self-center rounded-2xl bg-white p-2" role="img" aria-label={`QR code for ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />
      </section>
      <Card>
        <CardTitle>Direct bookings, last 90 days</CardTitle>
        <p className="mt-3 font-heading text-5xl font-bold tabular-nums">{formatINR(savings.directRevenue)}</p>
        {savings.directRevenue > 0 && (
          <div aria-hidden className="mt-4 flex h-10 gap-0.5">
            <span className="rounded-l-lg bg-direct" style={{ width: `${100 - SAVINGS_PERCENT}%` }} />
            <span className="rounded-r-lg bg-marigold" style={{ width: `${SAVINGS_PERCENT}%` }} />
          </div>
        )}
        <p className="mt-3 flex items-center gap-2"><span aria-hidden className="size-3 shrink-0 rounded-sm bg-marigold" /><span>About <strong>{formatINR(savings.estimatedSaved)}</strong> you did not pay in travel-site fees.</span></p>
        <p className="mt-2 text-sm text-muted-foreground">An estimate: it assumes travel sites would have taken about {SAVINGS_PERCENT}% of each booking.</p>
      </Card>
      <Card>
        <CardTitle>Invite another host</CardTitle>
        <p className="mt-1 text-muted-foreground">When a host you invite joins, you get a free month of Pro, confirmed by our team.</p>
        <p className="mt-3 rounded-xl bg-mist px-4 py-3 font-medium break-all">{referral.url}</p>
        <div className="mt-3"><CopyButton text={referral.url} label="Copy invite link" /></div>
      </Card>
    </div>
  );
}
