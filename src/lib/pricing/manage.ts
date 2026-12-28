import "server-only";
import type { AdjustmentType, PricingRule, PricingRuleType, Prisma } from "@prisma/client";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { toUTCDate } from "@/lib/dates";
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
