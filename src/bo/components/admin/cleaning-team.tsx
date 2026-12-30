"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, Phone, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/bo/components/ui/button";
import { Input } from "@/bo/components/ui/input";
import { ResponsiveSheet } from "@/bo/components/admin/responsive-sheet";
import { Field, FormError, fieldControlClass } from "@/bo/components/admin/form-fields";
import { cn } from "@/lib/utils";

export type TeamMember = {
  id: string;
  name: string;
  role: string;
  phone: string | null;
  openTasks: number;
  dueToday: number;
  doneThisWeek: number;
};

function waLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
}

export function CleaningTeam({
  members,
  canManage,
  unassignedOpen,
}: {
  members: TeamMember[];
  canManage: boolean;
  unassignedOpen: number;
}) {
  const [sheet, setSheet] = useState({ open: false, session: 0 });
  return (
    <div className="space-y-4">
      {unassignedOpen > 0 && (
        <p className="rounded-xl border border-chart-4/30 bg-chart-4/8 px-4 py-3 text-sm text-foreground">
          <span className="font-semibold">{unassignedOpen}</span> open task{unassignedOpen === 1 ? " has" : "s have"} no
          one assigned. Open the task to give it to someone.
        </p>
      )}

      {canManage && (
        <Button
          size="lg"
          variant="outline"
          className="w-full lg:h-10 lg:w-auto"
          onClick={() => setSheet((s) => ({ open: true, session: s.session + 1 }))}
        >
          <Plus />
          Add cleaner
        </Button>
      )}

      {members.length === 0 ? (
        <p className="text-sm text-muted-foreground">No one on the cleaning team yet.</p>
      ) : (
        <ul className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          {members.map((m) => (
            <li key={m.id} className="soft-card p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {m.name
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold text-foreground">{m.name}</p>
                  <p className="text-xs capitalize text-muted-foreground">{m.role.toLowerCase()}</p>
                </div>
                {m.phone && (
                  <div className="flex shrink-0 gap-1.5">
                    <a
                      href={`tel:${m.phone}`}
                      aria-label={`Call ${m.name}`}
                      className="grid size-10 place-items-center rounded-full border border-border text-foreground"
                    >
                      <Phone className="size-4" />
                    </a>
                    <a
                      href={waLink(m.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp ${m.name}`}
                      className="grid size-10 place-items-center rounded-full border border-border text-chart-1"
                    >
                      <MessageCircle className="size-4" />
                    </a>
                  </div>
                )}
              </div>

              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                <Stat label="Due today" value={m.dueToday} highlight={m.dueToday > 0} />
                <Stat label="Open" value={m.openTasks} />
                <Stat label="Done (7d)" value={m.doneThisWeek} />
              </dl>

            </li>
          ))}
        </ul>
      )}

      {canManage && <MemberSheet session={sheet.session} open={sheet.open} onOpenChange={(open) => setSheet((s) => ({ ...s, open }))} />}
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={cn("rounded-lg py-2", highlight ? "bg-primary/8" : "bg-muted/60")}>
      <dt className="text-[0.6875rem] text-muted-foreground">{label}</dt>
      <dd className={cn("text-lg font-semibold tabular-nums", highlight ? "text-primary" : "text-foreground")}>{value}</dd>
    </div>
  );
}

function MemberSheet({ session, open, onOpenChange }: { session: number; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [saving, setSaving] = useState(false);
  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Add cleaner"
      description="With an email they can sign in and see only their tasks and expenses."
      size="sm"
      footer={
        <Button type="submit" form="member-sheet-form" size="lg" className="w-full lg:h-10" disabled={saving}>
          {saving && <Loader2 className="animate-spin" />}
          Add to team
        </Button>
      }
    >
      <MemberForm key={session} setSaving={setSaving} onDone={() => onOpenChange(false)} />
    </ResponsiveSheet>
  );
}

function MemberForm({ setSaving, onDone }: { setSaving: (saving: boolean) => void; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/operations/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not save.");
      toast.success(`${name} added to the team`);
      onDone();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form id="member-sheet-form" onSubmit={submit} className="space-y-4">
      <Field label="Name" required>
        <Input value={name} onChange={(e) => setName(e.target.value)} className={fieldControlClass} />
      </Field>
      <Field label="Phone" hint="To call or WhatsApp them.">
        <Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91" className={fieldControlClass} />
      </Field>
      <Field label="Email" hint="They sign in with a code sent here.">
        <Input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldControlClass} />
      </Field>
      <FormError>{error}</FormError>
    </form>
  );
}
