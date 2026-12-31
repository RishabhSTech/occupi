import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarPlus, ExternalLink, Receipt, Sparkles } from "lucide-react";
import { QuickAddButton } from "@/bo/components/admin/quick-add";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { KpiCard } from "@/bo/components/admin/kpi-card";
import { Badge } from "@/bo/components/ui/badge";
import { Button } from "@/bo/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/bo/components/ui/tabs";
import { BasePricingEditor } from "@/bo/components/admin/base-pricing-editor";
import { PricingRuleEditor } from "@/bo/components/admin/pricing-rule-editor";
import { DynamicPricingEditor } from "@/bo/components/admin/dynamic-pricing-editor";
import { toEditorSettings } from "@/bo/lib/pricing/quote";
import { DailyRateEditor } from "@/bo/components/admin/daily-rate-editor";
import { ReviewRow } from "@/bo/components/admin/review-row";
import { ReviewImportForm } from "@/bo/components/admin/review-import-form";
import { PropertyStatusActions } from "@/bo/components/admin/property-status-actions";
import { db } from "@/bo/lib/db";
import { buildPL, PL_TRANSACTION_SELECT } from "@/bo/lib/finance/calculations";
import { buildAdminReviewRows } from "@/bo/lib/admin/review-rows";
import { SOURCE_LABELS, STATUS_LABELS, sourceBadgeClass, statusBadgeClass } from "@/bo/lib/admin/sources";
import { addMonths, todayUTC } from "@/bo/lib/dates";
import { formatDateRange, formatINR, formatINRCompact } from "@/bo/lib/format";
import { requireAdminPage, inScope } from "@/bo/lib/auth/guards";
import { INVENTORY_ROLES, OFFICE_ROLES } from "@/bo/lib/auth/roles";
import { ListingEditor } from "./listing/listing-editor";
import { ListingEditor as GuestPageEditor } from "@/bo/components/admin/listing-editor";
import { listingEditorValue } from "@/lib/listing/editor-value";
import { siteUrlFor } from "@/lib/growth/share";
import { currentOrganization } from "@/lib/tenancy/current-organization";

export const dynamic = "force-dynamic";

export default async function AdminPropertyPage({
  params,
}: PageProps<"/admin/properties/[id]">) {
  const { id } = await params;
  const { scope, user } = await requireAdminPage(OFFICE_ROLES);
  const canEdit = INVENTORY_ROLES.includes(user.role);
  const org = await currentOrganization(user.id, user.organizationId);
  if (!inScope(scope, id)) notFound();

  const today = todayUTC();
  const pricingHorizon = addMonths(today, 3);

  const property = await db.property.findUnique({
    where: { id },
    include: {
      photos: { orderBy: { position: "asc" } },
      pricingRules: { orderBy: { priority: "desc" } },
      dailyRates: { where: { date: { gte: today, lte: pricingHorizon } }, orderBy: { date: "asc" } },
      dynamicPricing: true,
      transactions: { select: PL_TRANSACTION_SELECT },
      reviews: {
        include: {
          guest: { select: { name: true } },
          reservation: { select: { code: true, checkIn: true, checkOut: true } },
        },
        take: 100,
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      },
      units: { include: { feeds: true } },
      reservations: {
        include: { guest: { select: { name: true } } },
        orderBy: { checkIn: "desc" },
        take: 10,
      },
      cleaningTasks: {
        where: { status: { not: "READY" } },
        include: { assignedTo: { select: { name: true } } },
      },
      maintenanceTasks: { where: { status: { in: ["OPEN", "IN_PROGRESS"] } } },
    },
  });
  if (!property) notFound();

  const pl = buildPL(property.transactions);

  const reviewRows = buildAdminReviewRows(
    property.reviews.map((review) => ({
      ...review,
      property: { id: property.id, name: property.name, slug: property.slug },
    })),
  );
  const publishedRatings = property.reviews
    .filter((r) => r.status === "PUBLISHED")
    .map((r) => r.rating);
  const averageRating = publishedRatings.length
    ? publishedRatings.reduce((sum, r) => sum + r, 0) / publishedRatings.length
    : null;

  return (
    <AdminPage>
      <Link
        href="/admin/properties"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="size-4" />
        Back to properties
      </Link>

      <div className="mt-4">
        <PageHeader
          title={property.name}
          description={[property.locationArea, property.city].filter(Boolean).join(", ")}
          actions={
            <>
              <QuickAddButton kind="booking" propertyId={property.id}>
                <CalendarPlus />
                Booking
              </QuickAddButton>
              <QuickAddButton kind="expense" propertyId={property.id} variant="outline">
                <Receipt />
                Expense
              </QuickAddButton>
              <QuickAddButton kind="cleaning" propertyId={property.id} variant="outline">
                <Sparkles />
                Cleaning
              </QuickAddButton>
              <Button
                render={<Link href={`/admin/finance/property/${property.id}`} />}
                variant="outline"
                size="sm"
              >
                Finance
              </Button>
              {canEdit && (
                <PropertyStatusActions
                  propertyId={property.id}
                  propertyName={property.name}
                  status={property.status}
                  excludeFromBackOffice={property.excludeFromBackOffice}
                />
              )}
              <Button
                render={<Link href={`${siteUrlFor(org.slug)}/p/${property.slug}`} target="_blank" />}
                variant="outline"
                size="sm"
              >
                <ExternalLink />
                View listing
              </Button>
            </>
          }
        />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Base price" value={formatINR(Number(property.basePrice))} />
        <KpiCard label="Revenue" value={formatINRCompact(pl.grossRevenue)} />
        <KpiCard label="Net income" value={formatINRCompact(pl.netOperatingIncome)} />
        <KpiCard
          label="Open issues"
          value={String(property.maintenanceTasks.length)}
          tone={property.maintenanceTasks.length > 0 ? "warning" : "default"}
        />
      </div>

      <Tabs defaultValue="overview" className="mt-6">
        <TabsList className="w-full max-w-4xl">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {canEdit && <TabsTrigger value="listing">Listing</TabsTrigger>}
          <TabsTrigger value="rooms">Rooms</TabsTrigger>
          <TabsTrigger value="pricing">Pricing</TabsTrigger>
          <TabsTrigger value="channels">Channels</TabsTrigger>
          <TabsTrigger value="reviews">Reviews</TabsTrigger>
          <TabsTrigger value="bookings">Bookings</TabsTrigger>
          <TabsTrigger value="ops">Operations</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          {canEdit ? (
            <div className="oc-theme oc-app !min-h-0 !bg-transparent">
              <ListingEditor
                propertyId={property.id}
                photos={property.photos.map((p) => ({ id: p.id, url: p.url, alt: p.alt }))}
                status={property.status}
                basics={{
                  name: property.name, description: property.description, city: property.city, state: property.state, addressLine: property.addressLine,
                  basePrice: Number(property.basePrice), cleaningFee: Number(property.cleaningFee),
                  maxGuests: property.maxGuests, bedrooms: property.bedrooms, beds: property.beds, bathrooms: property.bathrooms,
                }}
                tagline={property.tagline}
              />
            </div>
          ) : (
            <Card title="About this home">
              <p className="text-sm whitespace-pre-line text-muted-foreground">{property.description || "No description yet."}</p>
            </Card>
          )}
        </TabsContent>

        {canEdit && (
          <TabsContent value="listing" className="mt-6">
            <GuestPageEditor propertyId={property.id} propertyName={property.name} maxGuests={property.maxGuests} initial={listingEditorValue(property)} />
          </TabsContent>
        )}

        <TabsContent value="rooms" className="mt-6">
          <Card title="Units">
            <ul className="divide-y divide-border">
              {property.units.map((unit) => (
                <li key={unit.id} className="flex items-center justify-between py-2 first:pt-0 last:pb-0">
                  <span className="text-sm font-medium text-foreground">
                    {unit.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {unit.maxGuests} guests · {unit.bedrooms} bed ·{" "}
                    {unit.bathrooms} bath
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </TabsContent>

        <TabsContent value="pricing" className="mt-6 space-y-6">
          <Card title="Base pricing">
            <BasePricingEditor
              propertyId={property.id}
              initial={{
                basePrice: Number(property.basePrice),
                cleaningFee: Number(property.cleaningFee),
              }}
            />
          </Card>

          <Card title="Pricing rules" description="Stacks on top of the base rate, highest priority first.">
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
          </Card>

          <Card title="Date overrides" description="Takes precedence over the base rate and any rules for that night.">
            <DailyRateEditor
              propertyId={property.id}
              overrides={property.dailyRates.map((o) => ({
                date: o.date.toISOString().slice(0, 10),
                price: Number(o.price),
              }))}
            />
          </Card>

          <section className="soft-card p-6">
            <DynamicPricingEditor
              embedded
              propertyId={property.id}
              basePrice={Number(property.basePrice)}
              initial={toEditorSettings(property.dynamicPricing)}
            />
          </section>
        </TabsContent>

        <TabsContent value="channels" className="mt-6">
          <Card title="Linked calendars" description="Link Airbnb, Booking.com and Agoda on the Booking sites screen.">
            {property.units.every((u) => u.feeds.length === 0) ? (
              <p className="text-sm text-muted-foreground">No booking site is linked to this home yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {property.units.flatMap((u) => u.feeds).map((feed) => (
                  <li key={feed.id} className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                    <p className="text-sm font-medium text-foreground">{SOURCE_LABELS[feed.source]}</p>
                    <Badge className={feed.status === "OK" ? "border-chart-1/25 bg-chart-1/10 text-chart-1" : "border-destructive/25 bg-destructive/10 text-destructive"}>
                      {feed.status === "OK" ? "working" : feed.status.toLowerCase()}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="reviews" className="mt-6">
          <Card
            title="Reviews"
            description={
              averageRating
                ? `${averageRating.toFixed(2)} average across ${publishedRatings.length} published review${publishedRatings.length === 1 ? "" : "s"}`
                : "No published reviews yet."
            }
          >
            <div className="mb-4 flex justify-end">
              <ReviewImportForm properties={[{ id: property.id, name: property.name }]} />
            </div>
            {reviewRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing here yet. Guest reviews appear automatically once a stay is over; anything from the
                channels can be added by hand above.
              </p>
            ) : (
              <ul className="-mx-6 divide-y divide-border">
                {reviewRows.map((review) => (
                  <ReviewRow key={review.id} review={review} />
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="bookings" className="mt-6">
          <Card title="Recent bookings">
            <ul className="divide-y divide-border">
              {property.reservations.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-4 py-2 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {r.guest.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateRange(r.checkIn, r.checkOut)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={sourceBadgeClass(r.source)}>
                      {SOURCE_LABELS[r.source]}
                    </Badge>
                    <Badge className={statusBadgeClass(r.status)}>
                      {STATUS_LABELS[r.status]}
                    </Badge>
                    <span className="text-sm font-medium tabular-nums text-foreground">
                      {formatINR(Number(r.total))}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </TabsContent>

        <TabsContent value="ops" className="mt-6 space-y-6">
          <Card title="Cleaning queue">
            {property.cleaningTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing pending - the home is turned over.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {property.cleaningTasks.map((task) => (
                  <li key={task.id} className="flex items-center justify-between py-2 text-sm first:pt-0 last:pb-0">
                    <span className="capitalize text-foreground">
                      {task.status.toLowerCase().replace(/_/g, " ")}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {task.assignedTo?.name ?? "Unassigned"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Open maintenance">
            {property.maintenanceTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No open issues.</p>
            ) : (
              <ul className="divide-y divide-border">
                {property.maintenanceTasks.map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-4 py-2 text-sm first:pt-0 last:pb-0">
                    <span className="text-foreground">{task.title}</span>
                    <Badge className="border-chart-4/25 bg-chart-4/10 text-chart-4">
                      {task.priority.toLowerCase()}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </AdminPage>
  );
}

function Card({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="soft-card p-6">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {description && (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      )}
      <div className="mt-4">{children}</div>
    </section>
  );
}
