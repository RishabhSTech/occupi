import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { isOwnStorageUrl } from "@/bo/lib/storage/s3";
import { db } from "@/bo/lib/db";
import { parseISODate, startOfMonthUTC } from "@/bo/lib/dates";
import { getCurrentAdminUser } from "@/bo/lib/auth/current-user";
import { getPropertyScope, inScope, outOfScope } from "@/bo/lib/auth/guards";
import { EXPENSE_SUBMIT_ROLES, FINANCE_ROLES } from "@/bo/lib/auth/roles";
import { formatINR } from "@/bo/lib/format";
import { resolveExpenseDates } from "@/bo/lib/finance/expense-dates";

const schema = z.object({
  propertyId: z.string().min(1),
  categoryId: z.string().min(1),
  amount: z.number().positive("Amount must be greater than zero."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  // YYYY-MM: count this in a different month than the day it was paid.
  countMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullable().optional(),
  frequency: z.enum(["ONE_TIME", "MONTHLY", "YEARLY"]).default("ONE_TIME"),
  description: z.string().max(300).optional(),
  paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CARD", "OTHER"]).default("BANK_TRANSFER"),
  status: z.enum(["PENDING", "PAID", "OVERDUE", "APPROVED"]).default("PAID"),
  receiptUrl: z.string().refine(isOwnStorageUrl, "Paste a link that starts with https://.").optional(),
  // Who paid personally; omitted/null = paid from the business account.
  paidBy: z.string().trim().min(1).max(60).nullable().optional(),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Check the expense details." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const [{ user }, category, property] = await Promise.all([
    getCurrentAdminUser(),
    db.transactionCategory.findUnique({ where: { id: data.categoryId } }),
    db.property.findUnique({ where: { id: data.propertyId } }),
  ]);

  if (!EXPENSE_SUBMIT_ROLES.includes(user.role)) {
    return NextResponse.json(
      { error: "You don't have permission to record expenses." },
      { status: 403 },
    );
  }
  if (!inScope(await getPropertyScope(user), data.propertyId)) return outOfScope();
  if (!category || !property) {
    return NextResponse.json(
      { error: "That property or expense category no longer exists. Refresh and pick again." },
      { status: 404 },
    );
  }

  // Team members outside finance log day-to-day spend only, and it waits for
  // finance to approve it. Setup capital, deposits and recurring schedules
  // stay a finance decision.
  const isFinance = FINANCE_ROLES.includes(user.role);
  if (!isFinance) {
    if (category.group !== "ONE_TIME_EXPENSE" && category.group !== "RECURRING_EXPENSE") {
      return NextResponse.json(
        { error: "Pick an operating expense category - finance records setup costs and deposits." },
        { status: 403 },
      );
    }
    data.status = "PENDING";
    data.frequency = "ONE_TIME";
  }

  // The category's group decides the transaction type, so refundable deposits
  // and setup capital never get counted as operating expenses.
  const type =
    category.group === "INITIAL_INVESTMENT"
      ? "INVESTMENT"
      : category.isRefundableDeposit
        ? "DEPOSIT_OUT"
        : "EXPENSE";

  const { date: bookDate, paidOn } = resolveExpenseDates(data.date, data.countMonth);

  const transaction = await db.transaction.create({
    data: {
      propertyId: data.propertyId,
      categoryId: data.categoryId,
      type,
      amount: new Prisma.Decimal(data.amount),
      date: bookDate,
      paidOn,
      description: data.description || `${category.name} - ${property.name}`,
      paymentMethod: data.paymentMethod,
      status: data.status,
      frequency: data.frequency,
      receiptUrl: data.receiptUrl || null,
      paidBy: data.paidBy ?? null,
      createdById: user.id,
      createdByName: user.name,
    },
  });

  if (data.frequency !== "ONE_TIME") {
    await db.recurringExpense.create({
      data: {
        propertyId: data.propertyId,
        categoryId: data.categoryId,
        amount: new Prisma.Decimal(data.amount),
        frequency: data.frequency,
        dayOfMonth: parseISODate(data.date).getUTCDate(),
        description: data.description || category.name,
        startDate: parseISODate(data.date),
        nextRunDate: startOfMonthUTC(
          new Date(
            Date.UTC(
              parseISODate(data.date).getUTCFullYear(),
              parseISODate(data.date).getUTCMonth() + 1,
              1,
            ),
          ),
        ),
      },
    });
  }

  await db.auditLog.create({
    data: {
      userId: user.id,
      userName: user.name,
      action: "EXPENSE_CREATED",
      entityType: "Transaction",
      entityId: transaction.id,
      summary: `${property.name} · ${category.name} ${formatINR(data.amount)}`,
      metadata: { amount: data.amount, categoryId: data.categoryId },
    },
  });

  return NextResponse.json({ id: transaction.id });
}
