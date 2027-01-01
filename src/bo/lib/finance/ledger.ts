import "server-only";
import { cache } from "react";
import type { Prisma, TransactionCategoryGroup } from "@prisma/client";
import { currentMembership, db } from "@/bo/lib/db";

const LINES: ["REVENUE" | "OTA_FEE" | "EXPENSE" | "PAYMENT_FEE", TransactionCategoryGroup, string][] = [
  ["REVENUE", "REVENUE", "Accommodation"],
  ["OTA_FEE", "OTA_FEE", "Channel Commission"],
  ["EXPENSE", "ONE_TIME_EXPENSE", "Host Tax"],
  ["PAYMENT_FEE", "PAYMENT_FEE", "Gateway Fee"],
];

/** The expense and income heads every business starts with. */
const CATEGORIES: [TransactionCategoryGroup, string[], string[]?][] = [
  ["INITIAL_INVESTMENT", ["Security Deposit", "Furniture", "Interior", "Paint", "Appliances", "Kitchen Setup", "Electronics", "Decor", "Repairs", "Miscellaneous"], ["Security Deposit"]],
  ["RECURRING_EXPENSE", ["Rent", "Cleaning", "Laundry", "Electricity", "Internet", "Maintenance", "Consumables", "Staff", "Property Management", "Miscellaneous"]],
  ["ONE_TIME_EXPENSE", ["Emergency Repair", "Replacement", "Plumbing", "Electrical", "Appliance Repair", "Deep Cleaning", "Host Tax", "Items Ordered for Guests", "Miscellaneous"]],
  ["REVENUE", ["Accommodation", "Extra Guest", "Late Checkout", "Extra Mattress", "Other Flat Booking", "Other Extras"]],
  ["OTA_FEE", ["Channel Commission"]],
  ["PAYMENT_FEE", ["Gateway Fee"]],
  ["DEPOSIT", ["Refundable Security Deposit"], ["Refundable Security Deposit"]],
];

export async function ensureCategories(client: Pick<Prisma.TransactionClient, "transactionCategory"> = db): Promise<void> {
  if ((await client.transactionCategory.count()) > 0) return;
  await client.transactionCategory.createMany({
    data: CATEGORIES.flatMap(([group, names, refundable]) =>
      names.map((name) => ({ group, name, isRefundableDeposit: refundable?.includes(name) ?? false })),
    ),
    skipDuplicates: true,
  });
}

/**
 * Brings the money ledger in line with the bookings before anything reads it.
 * Bookings arrive from the website, imported emails and the team, so rather than
 * posting at each of those places, confirmed stays are posted (and changed or
 * cancelled ones corrected) here, along with any regular bills that fell due.
 * `tx` must already be scoped to the business named.
 */
export async function postLedger(tx: Prisma.TransactionClient, organizationId: string): Promise<void> {
  // One sync at a time per business, so two screens opening together cannot post twice.
  await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${organizationId}))`;
  for (const [type, group, name] of LINES) {
    // Drop postings that no longer match their booking.
    await tx.$executeRaw`
      delete from ledger_entry e using reservation r
      where e.reservation_id = r.id and e.type = ${type}::"TransactionType"
        and e.category_id in (select id from transaction_category where "group" = ${group}::"TransactionCategoryGroup" and name = ${name})
        and (r.status not in ('CONFIRMED', 'COMPLETED') or e.date <> r.check_in or e.property_id <> r.property_id
          or e.amount <> case ${name} when 'Accommodation' then r.total when 'Channel Commission' then r.platform_fee when 'Host Tax' then r.host_tax else r.other_charges end)`;
    await tx.$executeRaw`
      insert into ledger_entry (id, property_id, category_id, type, amount, currency, date, description, payment_method, status, reservation_id, created_at, updated_at)
      select gen_random_uuid()::text, r.property_id, c.id, ${type}::"TransactionType",
             case ${name} when 'Accommodation' then r.total when 'Channel Commission' then r.platform_fee when 'Host Tax' then r.host_tax else r.other_charges end,
             r.currency, r.check_in, r.code, 'OTHER', 'PAID', r.id, now(), now()
      from reservation r
      join transaction_category c on c."group" = ${group}::"TransactionCategoryGroup" and c.name = ${name}
      where r.status in ('CONFIRMED', 'COMPLETED')
        and case ${name} when 'Accommodation' then r.total when 'Channel Commission' then r.platform_fee when 'Host Tax' then r.host_tax else r.other_charges end > 0
        and not exists (select 1 from ledger_entry e where e.reservation_id = r.id and e.category_id = c.id)`;
  }
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  const due = await tx.recurringExpense.findMany({ where: { status: "ACTIVE", nextRunDate: { lte: today } } });
  for (const bill of due) {
    let next = bill.nextRunDate;
    for (let i = 0; i < 36 && next <= today && (!bill.endDate || next <= bill.endDate); i++) {
      await tx.transaction.create({
        data: {
          propertyId: bill.propertyId,
          categoryId: bill.categoryId,
          recurringExpenseId: bill.id,
          type: "EXPENSE",
          amount: bill.amount,
          date: next,
          status: "PENDING",
          frequency: bill.frequency,
          description: bill.description,
        },
      });
      const step = bill.frequency === "YEARLY" ? 12 : 1;
      next = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + step, Math.min(bill.dayOfMonth, 28)));
      if (bill.frequency === "ONE_TIME") break;
    }
    await tx.recurringExpense.update({
      where: { id: bill.id },
      data: { nextRunDate: next, ...(bill.frequency === "ONE_TIME" || (bill.endDate && next > bill.endDate) ? { status: "ENDED" as const } : {}) },
    });
  }
}

export const syncLedger = cache(async (): Promise<void> => {
  const membership = await currentMembership();
  if (!membership || membership.role === "CLEANER") return;
  await ensureCategories();
  await db.$transaction((tx) => postLedger(tx, membership.organizationId), { timeout: 20_000 });
});
