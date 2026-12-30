import "server-only";
import type { Prisma } from "@prisma/client";
import type { ExpensePayer } from "@/bo/lib/finance/payers";
import { db } from "@/bo/lib/db";
import { PAYERS } from "@/bo/lib/finance/payers";

const EXPENSE_TYPES = ["EXPENSE", "INVESTMENT", "DEPOSIT_OUT"] as const;

/**
 * What a person is owed: expenses they paid personally, not yet paid back.
 * Expenses still waiting for approval aren't owed until finance approves
 * them. Every property counts - a hidden property's bills are still real.
 */
export function owedWhere(payer: ExpensePayer): Prisma.TransactionWhereInput {
  return {
    type: { in: [...EXPENSE_TYPES] },
    paidBy: payer,
    reimbursedAt: null,
    status: { not: "PENDING" },
  };
}

export type ReimbursementSummary = {
  payer: ExpensePayer;
  label: string;
  owed: number;
  owedCount: number;
  owedIds: string[];
  /** Paid personally but still waiting for approval. */
  awaitingApproval: number;
};

export async function getReimbursementSummary(): Promise<ReimbursementSummary[]> {
  const [owed, pending] = await Promise.all([
    db.transaction.findMany({
      where: { type: { in: [...EXPENSE_TYPES] }, paidBy: { not: null }, reimbursedAt: null, status: { not: "PENDING" } },
      select: { id: true, paidBy: true, amount: true },
    }),
    db.transaction.findMany({
      where: { type: { in: [...EXPENSE_TYPES] }, paidBy: { not: null }, reimbursedAt: null, status: "PENDING" },
      select: { paidBy: true, amount: true },
    }),
  ]);
  const payers = [...new Set([...owed, ...pending].map((t) => t.paidBy!))].sort();
  return payers.map((payer) => {
    const mine = owed.filter((t) => t.paidBy === payer);
    return {
      payer,
      label: payer,
      owed: mine.reduce((s, t) => s + Number(t.amount), 0),
      owedCount: mine.length,
      owedIds: mine.map((t) => t.id),
      awaitingApproval: pending.filter((t) => t.paidBy === payer).reduce((s, t) => s + Number(t.amount), 0),
    };
  });
}
