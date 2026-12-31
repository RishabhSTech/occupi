import { SourceBadge } from "@/bo/components/property/reviews/source-badge";
import type { ReviewTopicCount } from "@/bo/lib/property/review-topics";
import type { ReviewSummary } from "@/bo/lib/property/reviews";
import type { PublicReview } from "@/lib/listing/review-display";
import { RatingSummary } from "./rating-summary";
import { ReviewBrowser } from "./review-browser";

export function ReviewsSection({ summary, reviews, topics, isGuestFavourite }: { summary: ReviewSummary; reviews: PublicReview[]; topics: ReviewTopicCount[]; isGuestFavourite: boolean }) {
  if (reviews.length === 0) return <p className="text-sm text-muted-foreground">No reviews yet.</p>;

  // Where the reviews were written, most used first.
  const counts = new Map<PublicReview["source"], number>();
  for (const review of reviews) counts.set(review.source, (counts.get(review.source) ?? 0) + 1);
  const sources = [...counts].sort((a, b) => b[1] - a[1]);

  // Rendered once and handed to the browser component, so the dialog can show the same breakdown.
  const breakdown = <RatingSummary summary={summary} isGuestFavourite={isGuestFavourite} />;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Added by the host from</span>
        {sources.map(([source, count]) => (
          <SourceBadge key={source} source={source}>
            {count > 1 && <span className="text-muted-foreground">· {count}</span>}
          </SourceBadge>
        ))}
      </div>
      {breakdown}
      <ReviewBrowser reviews={reviews} topics={topics} summary={breakdown} />
    </div>
  );
}
