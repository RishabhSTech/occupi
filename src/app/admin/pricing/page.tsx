import Link from "next/link";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { db } from "@/bo/lib/db";
import { buildQuote } from "@/bo/lib/pricing/engine";
import { loadDynamicContext, toEditorSettings } from "@/bo/lib/pricing/quote";
import { addDays, addMonths, toISODate, todayUTC } from "@/bo/lib/dates";
import { formatINR } from "@/bo/lib/format";
import { PriceSuggestions } from "@/bo/components/admin/price-suggestions";
import { StatementTabs } from "@/bo/components/admin/statement-tabs";
import { ProOnly } from "@/components/billing/pro-only";
import { limitsOf } from "@/lib/billing/tier";
import { HOLIDAYS } from "@/lib/pricing/holidays";
import { loadSuggestions } from "@/lib/pricing/suggestions";
import { todayIn } from "@/lib/statement/build";
import { PricingRuleEditor } from "@/bo/components/admin/pricing-rule-editor";
import { DailyRateEditor } from "@/bo/components/admin/daily-rate-editor";
import { DynamicPricingEditor } from "@/bo/components/admin/dynamic-pricing-editor";
import { NightPriceList } from "@/bo/components/admin/night-price-list";

const PREVIEW_NIGHTS = 14;
import { requirePortfolioAccess } from "@/bo/lib/auth/guards";
import { INVENTORY_ROLES } from "@/bo/lib/auth/roles";

export const dynamic = "force-dynamic";

const inPlanOrder = <T,>(pro: boolean, tabs: T[]): T[] => (pro ? tabs : [...tabs].reverse());

export default async function PricingPage() {
  const { user } = await requirePortfolioAccess(INVENTORY_ROLES);
  const today = todayUTC();
  const localToday = todayIn("Asia/Kolkata");
  const { priceSuggestions } = await limitsOf(user.organizationId);
  const { homes, offHolidays } = priceSuggestions
    ? await db.$transaction(
        (tx) => loadSuggestions(tx, { organizationId: user.organizationId, today: localToday }),
        { timeout: 20_000 },
      )
    : { homes: [], offHolidays: [] };
  const holidays = HOLIDAYS.filter((h) => h.to >= localToday).map((h) => ({ ...h, on: !offHolidays.includes(h.id) }));
  const horizon = addMonths(today, 3);

  const properties = await db.property.findMany({
    include: {
      pricingRules: { orderBy: { priority: "desc" } },
      dailyRates: { where: { date: { gte: today, lte: horizon } }, orderBy: { date: "asc" } },
      dynamicPricing: true,
    },
    orderBy: { name: "asc" },
  });

  const previewEnd = addDays(today, PREVIEW_NIGHTS);
  const dynamicContexts = await Promise.all(
    properties.map((p) => loadDynamicContext(p.id, today, previewEnd, p.dynamicPricing)),
  );

  return (
    <AdminPage>
      <PageHeader
        title="Pricing"
        description={priceSuggestions ? "Suggested prices with their reasons, and the rates and rules you set yourself." : "The rates and rules you set yourself."}
      />

      <div className="mt-6">
        <StatementTabs
          label="Pricing"
          // Direct opens on its own prices, with the Pro tab after them.
          tabs={inPlanOrder(priceSuggestions, [
            {
              id: "suggested",
              label: "Suggested prices",
              content: priceSuggestions ? (
                <PriceSuggestions homes={homes} holidays={holidays} />
              ) : (
                <div className="pt-4">
                  <ProOnly title="Suggested prices">
                    A price for each free night with its reason: weekends, holidays, gaps and last-minute dates. Nothing changes until you tap Use.
                  </ProOnly>
                </div>
              ),
            },
            {
              id: "yours",
              label: "Your prices",
              content: (
              <div className="space-y-6 pt-4">
                {properties.map((property, index) => {
                  // Preview the next two weeks as a guest booking each night on its
                  // own today would be quoted. Quoting the fortnight as one stay
                  // would wrongly trigger stay-length rules (e.g. 7+ night discount).
                  const overrides = Object.fromEntries(
                    property.dailyRates.map((o) => [toISODate(o.date), Number(o.price)]),
                  );
                  const previewNights = Array.from({ length: PREVIEW_NIGHTS }, (_, i) => {
                    const night = addDays(today, i);
                    return buildQuote({
                      basePrice: Number(property.basePrice),
                      cleaningFee: 0,
                      checkIn: night,
                      checkOut: addDays(night, 1),
                      rules: property.pricingRules.map((r) => ({ ...r, adjustmentValue: Number(r.adjustmentValue) })),
                      dailyRateOverrides: overrides,
                      dynamic: dynamicContexts[index],
                    }).nights[0];
                  });
                  const dp = property.dynamicPricing;

                  return (
                    <section
                      key={property.id}
                      className="soft-card"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-6">
                        <div>
                          <Link
                            href={`/admin/properties/${property.id}`}
                            className="font-heading text-lg text-primary hover:text-primary"
                          >
                            {property.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            Base rate {formatINR(Number(property.basePrice))} / night
                            {dp?.isEnabled && (
                              <span className="ml-2 rounded-full bg-primary/10 px-2 py-1 font-medium text-primary">
                                Dynamic pricing on
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-6 p-6 lg:grid-cols-2">
                        <div>
                          <PricingRuleEditor
                            propertyId={property.id}
                            rules={property.pricingRules.map((rule) => ({
                              id: rule.id,
                              name: rule.name,
                              type: rule.type,
                              adjustmentType: rule.adjustmentType,
                              adjustmentValue: Number(rule.adjustmentValue),
                              isActive: rule.isActive,
                            }))}
                          />
                          <DailyRateEditor
                            propertyId={property.id}
                            overrides={property.dailyRates.map((o) => ({
                              date: o.date.toISOString().slice(0, 10),
                              price: Number(o.price),
                            }))}
                          />
                          <DynamicPricingEditor
                            propertyId={property.id}
                            basePrice={Number(property.basePrice)}
                            initial={toEditorSettings(dp)}
                          />
                        </div>

                        <div>
                          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            Next {PREVIEW_NIGHTS} nights
                          </h3>
                          <NightPriceList nights={previewNights} />
                        </div>
                      </div>
                    </section>
                  );
                })}
              </div>
              ),
            },
          ])}
        />
      </div>
    </AdminPage>
  );
}
