import "server-only";
import type { DynamicPricing, Prisma } from "@prisma/client";
import { assertCan, NotFoundError, type Actor } from "@/lib/auth/permissions";
import { gstChargedTx } from "@/lib/billing/gst-addon";
import { addDays, differenceInNights, MAX_STAY_NIGHTS, toISODate } from "@/lib/dates";
import { withTenant } from "@/lib/db/tenant";
import {
  buildQuote,
  findGapNights,
  type DynamicPricingConfig,
  type DynamicPricingContext,
  type PricingRuleInput,
  type Quote,
} from "./engine";
import { DEFAULT_DYNAMIC_PRICING, type DynamicPricingSettings } from "./settings";

export function toEditorSettings(row: DynamicPricing | null | undefined): DynamicPricingSettings {
  if (!row) return DEFAULT_DYNAMIC_PRICING;
  return {
    isEnabled: row.isEnabled,
    minPrice: row.minPrice == null ? null : Number(row.minPrice),
    maxPrice: row.maxPrice == null ? null : Number(row.maxPrice),
    demandEnabled: row.demandEnabled,
    highDemandThreshold: row.highDemandThreshold,
    highDemandMarkup: Number(row.highDemandMarkup),
    lowDemandThreshold: row.lowDemandThreshold,
    lowDemandDiscount: Number(row.lowDemandDiscount),
    lowDemandWithinDays: row.lowDemandWithinDays,
    gapEnabled: row.gapEnabled,
    gapMaxNights: row.gapMaxNights,
    gapDiscount: Number(row.gapDiscount),
  };
}

function toDynamicConfig(row: DynamicPricing): DynamicPricingConfig {
  const s = toEditorSettings(row);
  return {
    minPrice: s.minPrice,
    maxPrice: s.maxPrice,
    demand: s.demandEnabled
      ? {
          highThreshold: s.highDemandThreshold,
          highMarkup: s.highDemandMarkup,
          lowThreshold: s.lowDemandThreshold,
          lowDiscount: s.lowDemandDiscount,
          lowWithinDays: s.lowDemandWithinDays,
        }
      : null,
    gap: s.gapEnabled ? { maxNights: s.gapMaxNights, discount: s.gapDiscount } : null,
  };
}

/** % of the organization's OTHER active properties' units that are booked (not just blocked) on each night in [from, to). */
async function portfolioDemand(tx: Prisma.TransactionClient, organizationId: string, propertyId: string, from: Date, to: Date) {
  const others = { organizationId, propertyId: { not: propertyId }, property: { status: "ACTIVE" as const, isSample: false } };
  const [unitCount, booked] = await Promise.all([
    tx.unit.count({ where: others }),
    tx.inventoryNight.groupBy({
      by: ["date"],
      where: { organizationId, date: { gte: from, lt: to }, reservationId: { not: null }, unit: others },
      _count: { _all: true },
    }),
  ]);
  if (unitCount === 0) return {};
  return Object.fromEntries(booked.map((r) => [toISODate(r.date), Math.round((r._count._all / unitCount) * 100)]));
}

/** Nights in [from, to) where every unit of this property is booked or blocked. */
export async function occupiedNights(tx: Prisma.TransactionClient, propertyId: string, from: Date, to: Date) {
  const [unitCount, nights] = await Promise.all([
    tx.unit.count({ where: { propertyId } }),
    tx.inventoryNight.groupBy({
      by: ["date"],
      where: { date: { gte: from, lt: to }, unit: { propertyId } },
      _count: { _all: true },
    }),
  ]);
  return new Set(nights.filter((n) => unitCount > 0 && n._count._all >= unitCount).map((n) => toISODate(n.date)));
}

export async function loadDynamicContext(
  tx: Prisma.TransactionClient,
  organizationId: string,
  propertyId: string,
  from: Date,
  to: Date,
): Promise<DynamicPricingContext | null> {
  const row = await tx.dynamicPricing.findUnique({ where: { propertyId } });
  if (!row?.isEnabled) return null;
  const config = toDynamicConfig(row);
  const reach = config.gap?.maxNights ?? 0;
  const [demandByDate, occupied] = await Promise.all([
    config.demand ? portfolioDemand(tx, organizationId, propertyId, from, to) : Promise.resolve({}),
    config.gap ? occupiedNights(tx, propertyId, addDays(from, -reach - 1), addDays(to, reach + 1)) : Promise.resolve(new Set<string>()),
  ]);
  return { config, demandByDate, gapNights: config.gap ? findGapNights(occupied, from, to, config.gap.maxNights) : [] };
}

/** The one way to price a stay. Runs inside the caller's tenant transaction so the quote and a booking see one snapshot. */
export async function quoteStay(
  tx: Prisma.TransactionClient,
  propertyId: string,
  checkIn: Date,
  checkOut: Date,
  opts: { cleaningFee?: number } = {},
): Promise<Quote> {
  if (differenceInNights(checkIn, checkOut) > MAX_STAY_NIGHTS) {
    throw new Error(`A stay can be at most ${MAX_STAY_NIGHTS} nights.`);
  }
  const property = await tx.property.findUnique({ where: { id: propertyId } });
  if (!property) throw new NotFoundError("Property");
  const [gst, rules, overrides, dynamic] = await Promise.all([
    gstChargedTx(tx, property.organizationId),
    tx.pricingRule.findMany({ where: { propertyId, isActive: true } }),
    tx.dailyRate.findMany({ where: { propertyId, date: { gte: checkIn, lt: checkOut } } }),
    loadDynamicContext(tx, property.organizationId, propertyId, checkIn, checkOut),
  ]);
  const ruleInputs: PricingRuleInput[] = rules.map((r) => ({
    name: r.name,
    type: r.type,
    adjustmentType: r.adjustmentType,
    adjustmentValue: Number(r.adjustmentValue),
    startDate: r.startDate,
    endDate: r.endDate,
    minNights: r.minNights,
    priority: r.priority,
    isActive: r.isActive,
  }));
  return buildQuote({
    basePrice: Number(property.basePrice),
    cleaningFee: opts.cleaningFee ?? Number(property.cleaningFee),
    checkIn,
    checkOut,
    rules: ruleInputs,
    dailyRateOverrides: Object.fromEntries(overrides.map((o) => [toISODate(o.date), Number(o.price)])),
    dynamic,
    gst,
  });
}

export async function quoteForActor(actor: Actor, propertyId: string, checkIn: Date, checkOut: Date): Promise<Quote> {
  assertCan(actor, "property:read");
  return withTenant(actor, (tx) => quoteStay(tx, propertyId, checkIn, checkOut));
}
