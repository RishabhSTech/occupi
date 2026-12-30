"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Loader2, Plus } from "lucide-react";
import type { RoleName } from "@/bo/lib/types";
import { toast } from "sonner";
import { Badge } from "@/bo/components/ui/badge";
import { Button } from "@/bo/components/ui/button";
import { Input } from "@/bo/components/ui/input";
import { ResponsiveSheet } from "@/bo/components/admin/responsive-sheet";
import { Field, FormError, NativeSelect, fieldControlClass } from "@/bo/components/admin/form-fields";

const ROLE_OPTIONS: { value: RoleName; label: string; hint: string }[] = [
  { value: "MANAGER", label: "Manager", hint: "Bookings, homes, prices, your website, cleaning." },
  { value: "OPERATIONS", label: "Staff", hint: "Bookings, guests, cleaning and repairs." },
  { value: "CLEANER", label: "Cleaner", hint: "Their cleaning tasks and expenses only." },
];
const roleLabel = (role: RoleName) => (role === "SUPER_ADMIN" ? "Owner" : (ROLE_OPTIONS.find((r) => r.value === role)?.label ?? role.toLowerCase()));

export type UserManagerUser = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: RoleName;
};

type Sheet = { open: boolean; session: number; user: UserManagerUser | null };

export function UserManager({ initialUsers }: { initialUsers: UserManagerUser[] }) {
  const [users, setUsers] = useState(initialUsers);
  const [sheet, setSheet] = useState<Sheet>({ open: false, session: 0, user: null });
  const [saving, setSaving] = useState(false);

  const open = (user: UserManagerUser | null) => setSheet((s) => ({ open: true, session: s.session + 1, user }));

  return (
    <div className="mt-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{users.length} people</p>
        <Button size="sm" onClick={() => open(null)}>
          <Plus />
          Add person
        </Button>
      </div>

      <ul className="mt-3 divide-y divide-border overflow-hidden soft-card">
        {users.map((user) => {
          return (
            <li key={user.id}>
              <button
                type="button"
                onClick={() => user.role !== "SUPER_ADMIN" && open(user)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-muted/60 lg:hover:bg-muted/40"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {user.name
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-foreground">{user.name}</span>
                    <Badge className="border-border bg-muted text-muted-foreground">
                      {roleLabel(user.role)}
                    </Badge>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {user.email ?? user.phone ?? "No contact on file"}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          );
        })}
        {users.length === 0 && <li className="p-6 text-sm text-muted-foreground">No back-office users yet.</li>}
      </ul>

      <ResponsiveSheet
        open={sheet.open}
        onOpenChange={(o) => setSheet((s) => ({ ...s, open: o }))}
        title={sheet.user ? sheet.user.name : "Add person"}
        description={sheet.user ? "Change their job, or remove them." : "They sign in with a code sent to their email."}
        size="md"
        footer={
          <Button type="submit" form="user-form" size="lg" className="w-full lg:h-10" disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            {sheet.user ? "Save changes" : "Add person"}
          </Button>
        }
      >
        <UserForm
          key={sheet.session}
          user={sheet.user}
          setSaving={setSaving}
          onRemoved={(id) => {
            setUsers((current) => current.filter((u) => u.id !== id));
            setSheet((s) => ({ ...s, open: false }));
          }}
          onSaved={() => setSheet((s) => ({ ...s, open: false }))}
        />
      </ResponsiveSheet>
    </div>
  );
}

function UserForm({
  user,
  setSaving,
  onSaved,
  onRemoved,
}: {
  user: UserManagerUser | null;
  setSaving: (saving: boolean) => void;
  onSaved: () => void;
  onRemoved: (id: string) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [role, setRole] = useState<RoleName>(user?.role ?? "OPERATIONS");
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!user || !window.confirm(`Remove ${user.name} from your team? They will no longer be able to sign in here.`)) return;
    setSaving(true);
    const res = await fetch(`/api/admin/users?id=${encodeURIComponent(user.id)}`, { method: "DELETE" });
    setSaving(false);
    if (!res.ok) return setError((await res.json().catch(() => ({}))).error ?? "Could not remove them.");
    toast.success(`${user.name} removed`);
    onRemoved(user.id);
    router.refresh();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Enter their name.");
    if (!email.trim() && !phone.trim()) return setError("Add an email or a phone number to sign in with.");
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role: role === "OPERATIONS" ? "STAFF" : role,
      };
      const res = await fetch("/api/admin/users", {
        method: user ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(user ? { id: user.id, role: body.role } : body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not save.");
      toast.success(user ? "Saved" : `${body.name} added`);
      onSaved();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that user.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form id="user-form" onSubmit={submit} className="space-y-4">
      <Field label="Name" required>
        <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" disabled={!!user} className={fieldControlClass} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Phone">
          <Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91" disabled={!!user} className={fieldControlClass} />
        </Field>
        <Field label="Email">
          <Input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!!user} className={fieldControlClass} />
        </Field>
      </div>
      <Field label="Role" hint={ROLE_OPTIONS.find((r) => r.value === role)?.hint}>
        <NativeSelect value={role} onChange={(e) => setRole(e.target.value as RoleName)}>
          {ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </NativeSelect>
      </Field>

      {user && (
        <button type="button" onClick={remove} className="text-sm font-semibold text-destructive">
          Remove from team
        </button>
      )}

      <FormError>{error}</FormError>
    </form>
  );
}
