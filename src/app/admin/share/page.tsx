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
  const btn = "inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground";
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Share" description="Send guests to your own booking site and keep the whole fee." />
      <Card>
        <CardTitle>Your booking link</CardTitle>
        <p className="mt-2 break-all text-sm font-medium">{url}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <CopyButton text={url} label="Copy link" />
          <a className={btn} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
        </div>
        <div className="mt-4 w-40" role="img" aria-label={`QR code for ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />
      </Card>
      <Card>
        <CardTitle>Direct bookings, last 90 days</CardTitle>
        <p className="mt-2 text-2xl font-semibold tabular-nums">{formatINR(savings.directRevenue)}</p>
        <p className="text-sm">That is about <strong>{formatINR(savings.estimatedSaved)}</strong> you did not pay in travel-site fees.</p>
        <p className="mt-2 text-xs text-muted-foreground">An estimate: it assumes travel sites would have taken about {SAVINGS_PERCENT}% of each booking.</p>
      </Card>
      <Card>
        <CardTitle>Invite another host</CardTitle>
        <p className="mt-1 text-sm text-muted-foreground">When a host you invite joins, you get a free month of Pro, confirmed by our team.</p>
        <p className="mt-2 break-all text-sm font-medium">{referral.url}</p>
        <div className="mt-3"><CopyButton text={referral.url} label="Copy invite link" /></div>
      </Card>
    </div>
  );
}
