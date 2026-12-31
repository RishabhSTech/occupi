import Link from "next/link";
import type { ReviewStatus } from "@prisma/client";
import { MessageSquare, Star, TrendingUp } from "lucide-react";
import { AdminPage, PageHeader } from "@/bo/components/admin/page-header";
import { KpiCard } from "@/bo/components/admin/kpi-card";
import { Panel } from "@/bo/components/admin/panel";
import { ReviewRow } from "@/bo/components/admin/review-row";
import { ReviewImportForm } from "@/bo/components/admin/review-import-form";
import { db } from "@/bo/lib/db";
import { summariseReviews } from "@/bo/lib/property/reviews";
import { buildAdminReviewRows } from "@/bo/lib/admin/review-rows";
import { cn } from "@/lib/utils";
import { requirePortfolioAccess } from "@/bo/lib/auth/guards";
import { LISTING_ROLES } from "@/bo/lib/auth/roles";

export const dynamic = "force-dynamic";

const FILTERS: { value: string; label: string; status?: ReviewStatus }[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published", status: "PUBLISHED" },
  { value: "pending", label: "Pending", status: "PENDING" },
  { value: "hidden", label: "Hidden", status: "HIDDEN" },
];

export default async function AdminReviewsPage({
  searchParams,
}: PageProps<"/admin/reviews">) {
  await requirePortfolioAccess(LISTING_ROLES);
  const params = await searchParams;
  const filter = typeof params.status === "string" ? params.status : "all";
  const propertyFilter =
    typeof params.property === "string" ? params.property : undefined;
  const status = FILTERS.find((f) => f.value === filter)?.status;

  const [reviews, allScores, properties] = await Promise.all([
    db.review.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(propertyFilter ? { propertyId: propertyFilter } : {}),
      },
      include: {
        property: { select: { id: true, name: true, slug: true } },
        guest: { select: { name: true } },
        reservation: { select: { code: true, checkIn: true, checkOut: true } },
      },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      take: 200,
    }),
    db.review.findMany({
      where: { status: "PUBLISHED" },
      select: {
        rating: true,
        cleanliness: true,
        accuracy: true,
        checkIn: true,
        communication: true,
        location: true,
        value: true,
      },
    }),
    db.property.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const summary = summariseReviews(allScores);
  const pendingCount = await db.review.count({ where: { status: "PENDING" } });
  const replied = reviews.filter((r) => r.response).length;

  const rows = buildAdminReviewRows(reviews);

  function href(next: { status?: string; property?: string }) {
    const search = new URLSearchParams();
    const nextStatus = next.status ?? filter;
    const nextProperty =
      next.property === "" ? undefined : (next.property ?? propertyFilter);
    if (nextStatus && nextStatus !== "all") search.set("status", nextStatus);
    if (nextProperty) search.set("property", nextProperty);
    const query = search.toString();
    return query ? `/admin/reviews?${query}` : "/admin/reviews";
  }

  return (
    <AdminPage>
      <PageHeader
        title="Reviews"
        description="Keep what guests said on Airbnb, Booking.com and elsewhere in one place. Published reviews show on the home's page, with the site they came from."
        actions={<ReviewImportForm properties={properties} />}
      />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          label="Average rating"
          value={summary.average ? summary.average.toFixed(2) : "-"}
          hint={`${summary.count} published`}
          icon={Star}
        />
        <KpiCard
          label="5-star share"
          value={
            summary.count
              ? `${Math.round((summary.distribution[4] / summary.count) * 100)}%`
              : "-"
          }
          icon={TrendingUp}
        />
        <KpiCard
          label="Awaiting moderation"
          value={String(pendingCount)}
          tone={pendingCount > 0 ? "warning" : "default"}
        />
        <KpiCard
          label="Replied to"
          value={`${replied}/${rows.length}`}
          hint="Of the reviews shown"
          icon={MessageSquare}
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {FILTERS.map((option) => (
          <Link
            key={option.value}
            href={href({ status: option.value })}
            className={cn(
              "inline-flex h-8 items-center rounded-lg border px-4 text-sm font-medium transition-colors",
              filter === option.value
                ? "border-transparent bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {option.label}
          </Link>
        ))}

        <span className="mx-1 h-6 w-px bg-border" aria-hidden />

        <Link
          href={href({ property: "" })}
          className={cn(
            "inline-flex h-8 items-center rounded-lg border px-4 text-sm font-medium transition-colors",
            !propertyFilter
              ? "border-transparent bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:bg-muted",
          )}
        >
          All homes
        </Link>
        {properties.map((property) => (
          <Link
            key={property.id}
            href={href({ property: property.id })}
            className={cn(
              "inline-flex h-8 items-center rounded-lg border px-4 text-sm font-medium transition-colors",
              propertyFilter === property.id
                ? "border-transparent bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {property.name}
          </Link>
        ))}
      </div>

      <Panel className="mt-6" flush>
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            No reviews yet. Use Add review to copy in what a guest wrote.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((review) => (
              <ReviewRow key={review.id} review={review} />
            ))}
          </ul>
        )}
      </Panel>
    </AdminPage>
  );
}
