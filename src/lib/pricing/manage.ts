import "server-only";
import type { AdjustmentType, PricingRule, PricingRuleType, Prisma } from "@prisma/client";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { addDays, eachNight, toUTCDate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import type { DynamicPricingSettings } from "./settings";

async function requireProperty(tx: Prisma.TransactionClient, propertyId: string) {
  if (!(await tx.property.findUnique({ where: { id: propertyId }, select: { id: true } }))) {
    throw new NotFoundError("Property");
  }
}

export type PricingRuleInputRow = {
  id?: string;
  name: string;
  type: PricingRuleType;
  adjustmentType: AdjustmentType;
  adjustmentValue: number;
  startDate?: Date | null;
  endDate?: Date | null;
  minNights?: number | null;
  priority?: number;
  isActive?: boolean;
};

export async function upsertPricingRule(actor: Actor, propertyId: string, rule: PricingRuleInputRow): Promise<PricingRule> {
  assertCan(actor, "pricing:write");
  if (!rule.name.trim()) throw new Error("A pricing rule needs a name.");
  const { id, ...fields } = rule;
  return withTenant(actor, async (tx) => {
    await requireProperty(tx, propertyId);
    if (id) {
      const existing = await tx.pricingRule.findFirst({ where: { id, propertyId } });
      if (!existing) throw new NotFoundError("Pricing rule");
      return tx.pricingRule.update({ where: { id }, data: fields });
    }
    return tx.pricingRule.create({ data: { ...fields, organizationId: actor.organizationId, propertyId } });
  });
}

export async function deletePricingRule(actor: Actor, ruleId: string): Promise<void> {
  assertCan(actor, "pricing:write");
  await withTenant(actor, async (tx) => {
    const res = await tx.pricingRule.deleteMany({ where: { id: ruleId } });
    if (res.count === 0) throw new NotFoundError("Pricing rule");
  });
}

export async function setDailyRate(actor: Actor, propertyId: string, date: Date, price: number): Promise<void> {
  assertCan(actor, "pricing:write");
  if (!(price >= 0)) throw new Error("A daily rate cannot be negative.");
  const day = toUTCDate(date);
  await withTenant(actor, async (tx) => {
    await requireProperty(tx, propertyId);
    await tx.dailyRate.upsert({
      where: { propertyId_date: { propertyId, date: day } },
      create: { organizationId: actor.organizationId, propertyId, date: day, price },
      update: { price },
    });
  });
}

export async function clearDailyRate(actor: Actor, propertyId: string, date: Date): Promise<void> {
  assertCan(actor, "pricing:write");
  await withTenant(actor, async (tx) => {
    await requireProperty(tx, propertyId);
    await tx.dailyRate.deleteMany({ where: { propertyId, date: toUTCDate(date) } });
  });
}

export async function saveDynamicPricing(actor: Actor, propertyId: string, s: DynamicPricingSettings): Promise<void> {
  assertCan(actor, "pricing:write");
  const percents = [s.highDemandMarkup, s.lowDemandDiscount, s.gapDiscount];
  if (percents.some((p) => !(p >= 0 && p <= 100))) throw new Error("Percentages must be between 0 and 100.");
  if (s.minPrice != null && s.maxPrice != null && s.minPrice > s.maxPrice) {
    throw new Error("The minimum price cannot exceed the maximum price.");
  }
  await withTenant(actor, async (tx) => {
    await requireProperty(tx, propertyId);
    await tx.dynamicPricing.upsert({
      where: { propertyId },
      create: { ...s, organizationId: actor.organizationId, propertyId },
      update: s,
    });
  });
}

export const MAX_PRICE_NIGHTS = 62;

/** One extra percentage on Friday and Saturday nights; 0 removes it. */
export async function setWeekendMarkup(actor: Actor, propertyId: string, percent: number): Promise<void> {
  assertCan(actor, "pricing:write");
  if (!(percent >= 0 && percent <= 300)) throw new Error("Use a percentage between 0 and 300.");
  await withTenant(actor, async (tx) => {
    await requireProperty(tx, propertyId);
    await tx.pricingRule.deleteMany({ where: { propertyId, type: "WEEKEND" } });
    if (percent > 0) {
      await tx.pricingRule.create({ data: { organizationId: actor.organizationId, propertyId, name: "Weekend price", type: "WEEKEND", adjustmentType: "PERCENT", adjustmentValue: percent } });
    }
  });
}

/** Sets (or with a null price, removes) a special price on every night from `first` to `last`, both included. */
export async function setSpecialPrice(actor: Actor, propertyId: string, first: Date, last: Date, price: number | null): Promise<void> {
  assertCan(actor, "pricing:write");
  const from = toUTCDate(first);
  const end = toUTCDate(last);
  const nights = eachNight(from, addDays(end, 1));
  if (nights.length === 0 || nights.length > MAX_PRICE_NIGHTS) throw new Error(`Choose between 1 and ${MAX_PRICE_NIGHTS} nights.`);
  if (price !== null && !(price > 0 && price <= 10_000_000)) throw new Error("Enter a price above 0.");
  await withTenant(actor, async (tx) => {
    await requireProperty(tx, propertyId);
    await tx.dailyRate.deleteMany({ where: { propertyId, date: { gte: from, lte: end } } });
    if (price !== null) await tx.dailyRate.createMany({ data: nights.map((date) => ({ organizationId: actor.organizationId, propertyId, date, price })) });
  });
}
