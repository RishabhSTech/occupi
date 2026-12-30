"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, HandCoins, Info, Loader2, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import type { RoleName } from "@prisma/client";
import { Button } from "@/bo/components/ui/button";
import { Input } from "@/bo/components/ui/input";
import { Textarea } from "@/bo/components/ui/textarea";
import { ResponsiveSheet } from "@/bo/components/admin/responsive-sheet";
import {
  ChipGroup, Field, FormError, NativeSelect, parseAmount, todayISO,
} from "@/bo/components/admin/form-fields";
import { FINANCE_ROLES } from "@/bo/lib/auth/roles";
import { formatDateLong, formatINR } from "@/bo/lib/format";
import { safeHttpUrl } from "@/bo/lib/safe-url";
import { useQuickAdd } from "@/bo/components/admin/quick-add";
import type { ExpensePayer } from "@/bo/lib/finance/payers";

export type ExpenseCategoryOption = {
  id: string;
  name: string;
  group: string;
  isRefundableDeposit: boolean;
};

export type ExpenseRecord = {
  id: string;
  propertyId: string;
  categoryId: string;
  amount: number;
  /** YYYY-MM-DD the books count it on (the first of the month, if deferred). */
  date: string;
  /** YYYY-MM-DD it was actually paid, only when that's in a different month than `date`. */
  paidOn: string | null;
  paymentMethod: string;
  status: string;
  description: string | null;
  receiptUrl: string | null;
  createdById: string | null;
  createdByName: string | null;
  /** Who paid personally; null = business account. */
  paidBy: ExpensePayer | null;
  /** ISO timestamp the payer was paid back. */
  reimbursedAt: string | null;
};

function monthLabel(ym: string) {
  return new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** The six months after the one the expense was paid in. */
function countMonthOptions(paidISO: string): string[] {
  const [y, m] = paidISO.slice(0, 7).split("-").map(Number);
  if (!y || !m) return [];
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 + i + 1, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

const GROUP_LABELS: Record<string, string> = {
  ONE_TIME_EXPENSE: "Day-to-day",
  RECURRING_EXPENSE: "Bills & recurring",
  INITIAL_INVESTMENT: "Setup / investment",
  DEPOSIT: "Refundable deposit",
};
const GROUP_ORDER = ["ONE_TIME_EXPENSE", "RECURRING_EXPENSE", "INITIAL_INVESTMENT", "DEPOSIT"];
const STAFF_GROUPS = new Set(["ONE_TIME_EXPENSE", "RECURRING_EXPENSE"]);

const PAYMENT_OPTIONS = [
  { value: "UPI", label: "UPI" },
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank" },
  { value: "CARD", label: "Card" },
  { value: "OTHER", label: "Other" },
];
const STATUS_OPTIONS = [
  { value: "PAID", label: "Paid" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "OVERDUE", label: "Overdue" },
];
const FREQUENCY_OPTIONS = [
  { value: "ONE_TIME", label: "One-time" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "YEARLY", label: "Yearly" },
];

const FORM_ID = "expense-sheet-form";

export function ExpenseSheet({
  open,
  onOpenChange,
  session,
  role,
  userId,
  properties,
  categories,
  defaultPropertyId,
  expense,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Bumped on every open so the form starts fresh. */
  session: number;
  role: RoleName;
  userId: string;
  properties: { id: string; name: string }[];
  categories: ExpenseCategoryOption[];
  defaultPropertyId?: string;
  expense?: ExpenseRecord | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "save" | "delete" | "approve" | "paid" | "reimburse" | "unreimburse">(null);
  const isFinance = FINANCE_ROLES.includes(role);
  const isEdit = Boolean(expense);
  const readOnly =
    isEdit && !isFinance && !(expense!.createdById === userId && expense!.status === "PENDING");

  async function mutate(kind: "delete" | "approve" | "paid" | "reimburse" | "unreimburse") {
    if (!expense) return;
    if (kind === "delete" && !window.confirm("Delete this expense? It comes off the property's P&L.")) return;
    setBusy(kind);
    try {
      const res = await fetch(`/api/admin/expenses/${expense.id}`, {
        method: kind === "delete" ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body:
          kind === "delete"
            ? undefined
            : kind === "reimburse" || kind === "unreimburse"
              ? JSON.stringify({ reimbursed: kind === "reimburse" })
              : JSON.stringify({ status: kind === "approve" ? "APPROVED" : "PAID" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "That didn't work.");
      const payer = expense.paidBy ? expense.paidBy : "";
      toast.success(
        {
          delete: "Expense deleted",
          approve: "Expense approved",
          paid: "Marked as paid",
          reimburse: `Marked as reimbursed to ${payer}`,
          unreimburse: `${payer} is owed this again`,
        }[kind],
      );
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That didn't work.");
    } finally {
      setBusy(null);
    }
  }

  const footer = readOnly ? null : (
    <div className="flex gap-2">
      {isEdit && (
        <Button
          type="button"
          variant="destructive"
          size="lg"
          className="lg:h-10"
          disabled={busy !== null}
          onClick={() => mutate("delete")}
          aria-label="Delete expense"
        >
          {busy === "delete" ? <Loader2 className="animate-spin" /> : <Trash2 />}
        </Button>
      )}
      <Button type="submit" form={FORM_ID} size="lg" className="flex-1 lg:h-10" disabled={busy !== null}>
        {busy === "save" && <Loader2 className="animate-spin" />}
        {isEdit ? "Save changes" : isFinance ? "Save expense" : "Submit for approval"}
      </Button>
    </div>
  );

  const pendingBanner =
    isEdit && expense!.status === "PENDING" ? (
      <div className="rounded-xl border border-chart-4/25 bg-chart-4/8 p-3">
        <p className="text-sm font-medium text-foreground">Waiting for approval</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Logged by {expense!.createdByName ?? "the team"} · {formatDateLong(expense!.date)}
        </p>
        {isFinance && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="lg" className="lg:h-10" disabled={busy !== null} onClick={() => mutate("approve")}>
              {busy === "approve" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              Approve
            </Button>
            <Button size="lg" variant="outline" className="lg:h-10" disabled={busy !== null} onClick={() => mutate("paid")}>
              {busy === "paid" && <Loader2 className="animate-spin" />}
              Mark paid
            </Button>
          </div>
        )}
      </div>
    ) : null;

  // Who's owed this, and a one-tap way for finance to settle it.
  const reimbursementBanner =
    isEdit && expense!.paidBy ? (
      <div
        className={
          expense!.reimbursedAt
            ? "flex items-center gap-3 rounded-xl border border-chart-1/25 bg-chart-1/8 p-3"
            : "flex items-center gap-3 rounded-xl border border-chart-3/25 bg-chart-3/8 p-3"
        }
      >
        <HandCoins className={expense!.reimbursedAt ? "size-5 shrink-0 text-chart-1" : "size-5 shrink-0 text-chart-3"} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">
            {expense!.reimbursedAt
              ? `Reimbursed to ${expense!.paidBy}`
              : `${expense!.paidBy} paid this · ${formatINR(expense!.amount)} owed`}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {expense!.reimbursedAt
              ? `Paid back ${formatDateLong(expense!.reimbursedAt)}`
              : expense!.status === "PENDING"
                ? "Owed once the expense is approved."
                : "Out of their own pocket - not yet paid back."}
          </p>
        </div>
        {isFinance && expense!.status !== "PENDING" && (
          <Button
            type="button"
            size="sm"
            variant={expense!.reimbursedAt ? "outline" : "default"}
            disabled={busy !== null}
            onClick={() => mutate(expense!.reimbursedAt ? "unreimburse" : "reimburse")}
          >
            {busy === "reimburse" || busy === "unreimburse" ? (
              <Loader2 className="animate-spin" />
            ) : expense!.reimbursedAt ? (
              <Undo2 />
            ) : (
              <CheckCircle2 />
            )}
            {expense!.reimbursedAt ? "Undo" : "Mark reimbursed"}
          </Button>
        )}
      </div>
    ) : null;

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? (readOnly ? "Expense" : "Edit expense") : "Add expense"}
      description={
        isEdit
          ? undefined
          : isFinance
            ? "Counts against the property's P&L straight away."
            : "Finance reviews it before it's marked paid."
      }
      footer={footer}
      size="md"
    >
      <ExpenseFields
        key={session}
        isFinance={isFinance}
        readOnly={readOnly}
        properties={properties}
        categories={categories}
        defaultPropertyId={defaultPropertyId}
        expense={expense ?? null}
        banner={
          <>
            {pendingBanner}
            {reimbursementBanner}
          </>
        }
        onSaving={(saving) => setBusy(saving ? "save" : null)}
        onSaved={() => {
          onOpenChange(false);
          router.refresh();
        }}
      />
    </ResponsiveSheet>
  );
}

function ExpenseFields({
  isFinance,
  readOnly,
  properties,
  categories,
  defaultPropertyId,
  expense,
  banner,
  onSaving,
  onSaved,
}: {
  isFinance: boolean;
  readOnly: boolean;
  properties: { id: string; name: string }[];
  categories: ExpenseCategoryOption[];
  defaultPropertyId?: string;
  expense: ExpenseRecord | null;
  banner: React.ReactNode;
  onSaving: (saving: boolean) => void;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [propertyId, setPropertyId] = useState(
    expense?.propertyId ?? defaultPropertyId ?? (properties.length === 1 ? properties[0].id : ""),
  );
  const [categoryId, setCategoryId] = useState(expense?.categoryId ?? "");
  // `date` here is the day it was paid; `countMonth` optionally books it in a
  // later month (e.g. paid now, but belongs to a different month's profit).
  const [date, setDate] = useState(expense?.paidOn ?? expense?.date ?? todayISO());
  const [countMonth, setCountMonth] = useState(expense?.paidOn ? expense.date.slice(0, 7) : "");
  const [paymentMethod, setPaymentMethod] = useState(expense?.paymentMethod ?? "UPI");
  const [paidBy, setPaidBy] = useState<ExpensePayer | "">(expense?.paidBy ?? "");
  const [status, setStatus] = useState(expense?.status ?? "PAID");
  const [frequency, setFrequency] = useState("ONE_TIME");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [receiptUrl, setReceiptUrl] = useState<string | null>(expense?.receiptUrl ?? null);
  const { data } = useQuickAdd();
  const paidByOptions = [
    { value: "", label: "Business account" },
    ...[...new Set([...data.payers, ...(expense?.paidBy ? [expense.paidBy] : [])])].map((name) => ({ value: name, label: name })),
  ];
  const [error, setError] = useState<string | null>(null);

  const allowed = useMemo(
    () => categories.filter((c) => isFinance || STAFF_GROUPS.has(c.group) || c.id === expense?.categoryId),
    [categories, isFinance, expense?.categoryId],
  );
  const grouped = useMemo(
    () =>
      GROUP_ORDER.map((g) => [g, allowed.filter((c) => c.group === g)] as const).filter(
        ([, items]) => items.length > 0,
      ),
    [allowed],
  );
  const category = categories.find((c) => c.id === categoryId);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (readOnly) return;
    setError(null);
    const value = parseAmount(amount);
    if (!(value > 0)) return setError("Enter how much was spent.");
    if (!propertyId) return setError("Pick the property this was for.");
    if (!categoryId) return setError("Pick a category.");

    onSaving(true);
    try {
      const res = await fetch(expense ? `/api/admin/expenses/${expense.id}` : "/api/admin/expenses", {
        method: expense ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          categoryId,
          amount: value,
          date,
          countMonth: countMonth && countMonth !== date.slice(0, 7) ? countMonth : null,
          description,
          paymentMethod,
          paidBy: paidBy || null,
          receiptUrl: expense ? receiptUrl : receiptUrl ?? undefined,
          ...(isFinance ? { status } : {}),
          ...(!expense && isFinance ? { frequency } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save the expense.");
      toast.success(expense ? "Expense updated" : isFinance ? "Expense recorded" : "Sent for approval", {
        description: `${formatINR(value)} · ${properties.find((p) => p.id === propertyId)?.name ?? ""}`,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the expense.");
    } finally {
      onSaving(false);
    }
  }

  const safeReceipt = safeHttpUrl(receiptUrl);

  return (
    <form id={FORM_ID} onSubmit={submit} className="space-y-5">
      {banner}

      <fieldset disabled={readOnly} className="space-y-5">
        <div className="rounded-2xl bg-muted/60 px-4 py-4">
          <label htmlFor="expense-amount" className="text-xs font-semibold text-muted-foreground">
            Amount
          </label>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-3xl font-semibold text-muted-foreground">₹</span>
            <input
              id="expense-amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
              className="w-full min-w-0 bg-transparent text-4xl font-semibold tabular-nums text-foreground outline-none placeholder:text-muted-foreground/40"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Which property?" required>
            <NativeSelect value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
              <option value="">Choose property…</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="What was it for?" required>
            <NativeSelect value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">What was it for?</option>
              {grouped.map(([group, items]) => (
                <optgroup key={group} label={GROUP_LABELS[group] ?? group}>
                  {items.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          </Field>
          <Field label="When did you pay?" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-11 text-base lg:h-10 lg:text-sm" />
          </Field>
        </div>

        <Field
          label="Count it in"
          hint={
            countMonth && countMonth !== date.slice(0, 7)
              ? `Paid ${formatDateLong(date)}, but kept out of ${monthLabel(date.slice(0, 7))}'s profit - it shows up in ${monthLabel(countMonth)}.`
              : "Pick a later month if you're paying now for a month that hasn't started."
          }
        >
          <NativeSelect value={countMonth} onChange={(e) => setCountMonth(e.target.value)}>
            <option value="">The month I paid ({monthLabel(date.slice(0, 7))})</option>
            {countMonthOptions(date).map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </NativeSelect>
        </Field>

        <Field label="How was it paid?">
          <ChipGroup ariaLabel="Payment method" value={paymentMethod} onChange={setPaymentMethod} options={PAYMENT_OPTIONS} />
        </Field>

        <Field
          label="Paid by"
          hint={paidBy ? `${paidBy} gets this back - it shows under Reimbursements until marked paid.` : undefined}
        >
          <ChipGroup ariaLabel="Paid by" value={paidBy} onChange={setPaidBy} options={paidByOptions} />
        </Field>

        {isFinance && (
          <Field label="Paid yet?">
            <ChipGroup ariaLabel="Status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
          </Field>
        )}

        {isFinance && !expense && (
          <Field
            label="Repeats"
            hint={frequency !== "ONE_TIME" ? "Also sets up a recurring cost for this property from next month." : undefined}
          >
            <ChipGroup ariaLabel="Frequency" value={frequency} onChange={setFrequency} options={FREQUENCY_OPTIONS} />
          </Field>
        )}

        <Field label="Receipt link" hint="Paste a Drive or WhatsApp link to the bill, if you have one.">
          <input
            type="url"
            value={receiptUrl ?? ""}
            onChange={(e) => setReceiptUrl(e.target.value || null)}
            placeholder="https://"
            className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
          />
          {safeReceipt && (
            <a href={safeReceipt} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-medium text-primary hover:underline">
              Open the receipt
            </a>
          )}
        </Field>

        <Field label="Short note">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Plumber fixed the bathroom tap"
            rows={2}
            maxLength={300}
            className="text-base lg:text-sm"
          />
        </Field>

        {category?.isRefundableDeposit && (
          <Notice>
            Refundable deposits count as capital tied up, not an expense - they won&apos;t reduce net
            operating income.
          </Notice>
        )}
        {category?.group === "INITIAL_INVESTMENT" && (
          <Notice>Setup costs count as an expense in the month they&apos;re booked, so they&apos;re paid back out of earnings. They also feed capital recovery.</Notice>
        )}
      </fieldset>

      <FormError>{error}</FormError>
    </form>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-chart-3/8 p-3 text-xs leading-relaxed text-muted-foreground">
      <Info className="mt-0.5 size-3.5 shrink-0 text-chart-3" />
      <span>{children}</span>
    </p>
  );
}
