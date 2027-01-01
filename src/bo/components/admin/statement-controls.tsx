"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Printer } from "lucide-react";
import { NativeSelect, FormError } from "@/bo/components/admin/form-fields";
import { Button } from "@/bo/components/ui/button";
import { Switch } from "@/bo/components/ui/switch";

type Option = { value: string; label: string };

export function StatementFilters({
  month,
  home,
  owner,
  months,
  homes,
  owners,
}: {
  month: string;
  home: string;
  owner: string;
  months: Option[];
  homes: Option[];
  owners: Option[];
}) {
  const router = useRouter();

  function go(next: { month?: string; home?: string; owner?: string }) {
    const values = { month, home, owner, ...next };
    const query = new URLSearchParams(Object.entries(values).filter(([, v]) => v));
    router.push(`/admin/finance/statement?${query}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <NativeSelect aria-label="Month" value={month} onChange={(e) => go({ month: e.target.value })}>
        {months.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </NativeSelect>
      {owners.length > 0 && (
        <NativeSelect aria-label="Who it is for" value={owner} onChange={(e) => go({ owner: e.target.value, home: "" })}>
          <option value="">My statement</option>
          {owners.map((o) => <option key={o.value} value={o.value}>For {o.label}</option>)}
        </NativeSelect>
      )}
      {!owner && homes.length > 1 && (
        <NativeSelect aria-label="Home" value={home} onChange={(e) => go({ home: e.target.value })}>
          <option value="">All homes</option>
          {homes.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </NativeSelect>
      )}
    </div>
  );
}

export function PrintStatementButton() {
  return (
    <Button type="button" variant="outline" className="print:hidden" onClick={() => window.print()}>
      <Printer className="size-4" aria-hidden /> Print or save PDF
    </Button>
  );
}

export function StatementEmailSwitch({ on, next }: { on: boolean; next: string }) {
  const [checked, setChecked] = useState(on);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function change(value: boolean) {
    setChecked(value);
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/statement-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ on: value }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setChecked(!value);
      setError("Could not save that. Try again.");
    }
  }

  return (
    <div className="soft-card flex items-center justify-between gap-4 p-4 print:hidden">
      <label htmlFor="statement-email" className="min-w-0">
        <span className="block text-sm font-medium text-foreground">Email me the statement every month</span>
        <span className="block text-xs text-muted-foreground">
          {checked ? next : "Off. You can still open any month here."}
        </span>
        <FormError>{error}</FormError>
      </label>
      <Switch id="statement-email" checked={checked} disabled={busy} onCheckedChange={change} />
    </div>
  );
}
