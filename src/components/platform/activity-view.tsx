import { Ban, Gift, IndianRupee, KeyRound, MessageCircle, Star } from "lucide-react";
import Link from "next/link";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { Panel } from "@/bo/components/admin/panel";
import { day, describeActivity, istDay } from "@/lib/platform/insights";
import type { Activity, Snapshot } from "@/lib/platform/types";

const ICONS: Record<string, typeof Ban> = { "payment.recorded": IndianRupee, "plan.set": KeyRound, "founding.set": Star, "gst.set": IndianRupee, "status.set": Ban, "referral.granted": Gift, "free_month.started": Gift, "upgrade.requested": MessageCircle };

export function ActivityView({ data }: { data: Snapshot }) {
  const days = new Map<string, Activity[]>();
  for (const a of data.activity.slice(0, 100)) days.set(istDay(a.at), [...(days.get(istDay(a.at)) ?? []), a]);

  return (
    <AdminPage>
      <PageHeader title="Activity" description="Payments, plan changes, suspensions and requests" />
      {days.size === 0 ? (
        <Panel className="mt-6"><p className="text-sm text-muted-foreground">Nothing has happened yet.</p></Panel>
      ) : (
        [...days].map(([key, rows]) => (
          <Panel key={key} title={day(rows[0].at)} className="mt-4" flush>
            <ul className="divide-y divide-border">
              {rows.map((a) => {
                const Icon = ICONS[a.action] ?? KeyRound;
                return (
                  <li key={a.id} className="flex items-start gap-4 px-6 py-4">
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground"><Icon className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <Link href={`/platform/businesses/${a.businessId}`} className="block truncate text-sm font-semibold">{a.businessName}</Link>
                      <span className="block text-sm">{describeActivity(a)}</span>
                      <span className="block text-xs break-all text-muted-foreground">{a.actor}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))
      )}
    </AdminPage>
  );
}
