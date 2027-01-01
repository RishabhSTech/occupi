import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { Panel } from "@/bo/components/admin/panel";
import type { Snapshot } from "@/lib/platform/types";
import { KeysForm } from "./keys-form";

export function SystemView({ data }: { data: Snapshot }) {
  const ok = data.checks.filter((c) => c.ok).length;
  const failing = data.businesses.filter((b) => !b.suspended && (b.inbox === "error" || b.calendarsFailing > 0));

  return (
    <AdminPage>
      <PageHeader title="System" description={`${ok} of ${data.checks.length} settings in place`} />

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
        <Panel title="Keys" description="Stored encrypted. An empty box keeps what is saved.">
          <KeysForm sample={data.sample} />
        </Panel>
        <Panel title="Settings" description="Keys go above. The rest are set in Vercel." flush>
          <ul className="divide-y divide-border">
            {data.checks.map((c) => (
              <li key={c.id} className="flex items-start gap-4 px-6 py-4">
                {c.ok ? <CheckCircle2 className="mt-1 size-4 shrink-0 text-chart-1" aria-hidden /> : <AlertTriangle className="mt-1 size-4 shrink-0 text-chart-4" aria-hidden />}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{c.label}</span>
                  {!c.ok && <span className="block text-sm">{c.without}</span>}
                  <span className="block text-xs break-words text-muted-foreground">{c.settings}</span>
                </span>
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">{c.ok ? "Set" : "Missing"}</span>
              </li>
            ))}
          </ul>
        </Panel>
        </div>

        <div className="flex flex-col gap-4">
          <Panel title="Who can open this panel">
            <ul className="space-y-2">
              {data.admins.map((a) => (
                <li key={a} className="flex items-center gap-2 text-sm break-all"><ShieldCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden />{a}</li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted-foreground">Change the list with PLATFORM_ADMIN_EMAILS in Vercel.</p>
          </Panel>
          <Panel title="Syncing that is failing">
            {failing.length === 0 ? (
              <p className="text-sm text-muted-foreground">No business has a failing inbox or calendar.</p>
            ) : (
              <ul className="space-y-2">
                {failing.map((b) => <li key={b.id}><Link href={`/platform/businesses/${b.id}`} className="text-sm font-medium text-primary">{b.name}</Link></li>)}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </AdminPage>
  );
}
