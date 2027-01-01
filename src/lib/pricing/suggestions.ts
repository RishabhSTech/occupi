import type { Prisma } from "@prisma/client";
import { operatingProperty } from "@/bo/lib/property/back-office";
import { addDays, parseISODate, toISODate } from "@/lib/dates";
import { buildQuote, type PricingRuleInput } from "./engine";
import { HOLIDAYS, type Holiday } from "./holidays";
import { loadDynamicContext, occupiedNights } from "./quote";
import { SUGGEST_NIGHTS, suggestPrices, type Suggestion } from "./suggest";

export type HomeSuggestions = {
  propertyId: string;
  name: string;
  lowest: number;
  /** True when the host set the lowest price; otherwise it is four fifths of the base price. */
  lowestIsTheirs: boolean;
  suggestions: Suggestion[];
};

const DATE_RULES = new Set(["HOLIDAY", "HIGH_DEMAND", "CUSTOM_RANGE"]);

/** Suggestions for the next 90 nights of each home. `tx` must already be scoped to the business. */
export async function loadSuggestions(
  tx: Prisma.TransactionClient,
  options: { organizationId: string; today: string; propertyId?: string },
): Promise<{ homes: HomeSuggestions[]; offHolidays: string[] }> {
  const { organizationId, today, propertyId } = options;
  const from = parseISODate(today);
  const to = addDays(from, SUGGEST_NIGHTS);
  const { offHolidays } = await tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { offHolidays: true } });
  const holidays: Holiday[] = HOLIDAYS.filter((h) => !offHolidays.includes(h.id));

  const properties = await tx.property.findMany({
    where: { ...operatingProperty, ...(propertyId ? { id: propertyId } : {}) },
    include: {
      pricingRules: { where: { isActive: true } },
      dailyRates: { where: { date: { gte: from, lt: to } } },
      dynamicPricing: true,
      priceChoices: { where: { date: { gte: from, lt: to }, action: "SKIPPED" } },
    },
    orderBy: { name: "asc" },
  });

  const homes: HomeSuggestions[] = [];
  for (const property of properties) {
    const basePrice = Number(property.basePrice);
    if (basePrice <= 0) continue;
    const rules: PricingRuleInput[] = property.pricingRules.map((r) => ({ ...r, adjustmentValue: Number(r.adjustmentValue) }));
    const typed = Object.fromEntries(property.dailyRates.map((d) => [toISODate(d.date), Number(d.price)]));
    const dynamic = await loadDynamicContext(tx, organizationId, property.id, from, to);
    const occupied = await occupiedNights(tx, property.id, addDays(from, -3), addDays(to, 3));

    const nights = Array.from({ length: SUGGEST_NIGHTS }, (_, i) => {
      const night = addDays(from, i);
      const date = toISODate(night);
      const quoted = buildQuote({
        basePrice, cleaningFee: 0, checkIn: night, checkOut: addDays(night, 1),
        rules, dailyRateOverrides: typed, dynamic, today: from,
      }).nights[0];
      return { date, price: quoted.price, rules: quoted.appliedRules, typed: date in typed };
    });

    const ruled = new Set(
      nights
        .filter((n) => rules.some((r) => DATE_RULES.has(r.type) && r.startDate && r.endDate && n.date >= toISODate(r.startDate) && n.date <= toISODate(r.endDate)))
        .map((n) => n.date),
    );
    const theirs = property.dynamicPricing?.minPrice == null ? null : Number(property.dynamicPricing.minPrice);
    const lowest = theirs ?? Math.round(basePrice * 0.8);

    homes.push({
      propertyId: property.id,
      name: property.name,
      lowest,
      lowestIsTheirs: theirs !== null,
      suggestions: suggestPrices({
        today,
        nights,
        occupied,
        holidays,
        ruled,
        lowest,
        highest: property.dynamicPricing?.maxPrice == null ? null : Number(property.dynamicPricing.maxPrice),
        skipped: new Map(property.priceChoices.map((c) => [toISODate(c.date), Number(c.price)])),
      }),
    });
  }
  return { homes, offHolidays };
}

export class StaleSuggestionError extends Error {
  constructor() {
    super("These suggestions have changed. Refresh the page and look again.");
  }
}

/**
 * Takes or turns down suggestions. Each one must still be what is suggested now, at the price the host saw,
 * so a price they did not see is never saved.
 */
export async function chooseSuggestions(
  tx: Prisma.TransactionClient,
  options: { organizationId: string; today: string; propertyId: string; action: "use" | "skip"; nights: { date: string; price: number }[] },
): Promise<number> {
  const { organizationId, today, propertyId, action, nights } = options;
  const { homes } = await loadSuggestions(tx, { organizationId, today, propertyId });
  const current = new Map(homes[0]?.suggestions.map((s) => [s.date, s]));

  for (const { date, price } of nights) {
    const suggestion = current.get(date);
    if (!suggestion || suggestion.suggested !== price) throw new StaleSuggestionError();
    const day = parseISODate(date);
    const choice = { action: action === "use" ? "USED" : "SKIPPED", price, reason: suggestion.reasons.join(", ") };
    await tx.priceChoice.upsert({
      where: { propertyId_date: { propertyId, date: day } },
      create: { organizationId, propertyId, date: day, ...choice },
      update: choice,
    });
    if (action === "use") {
      await tx.dailyRate.upsert({
        where: { propertyId_date: { propertyId, date: day } },
        create: { organizationId, propertyId, date: day, price },
        update: { price },
      });
    }
  }
  return nights.length;
}
