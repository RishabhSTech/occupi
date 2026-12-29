import type { FeatureSlug } from "@/lib/marketing/features";
import { HomeScene } from "./kit";
import { BookingFormScreen, CalendarScreen, LinksScreen, ReviewScreen, ScreenFrame, TodayScreen } from "./screens";

function SiteScreen() {
  return (
    <ScreenFrame title="yourname, on Occupi">
      <div className="p-4">
        <p className="font-[family-name:var(--font-display-serif)] text-3xl">Palm Court Stays</p>
        <p className="text-muted-foreground">Two quiet rooms and a villa, ten minutes from the beach.</p>
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {([["Palm Court", "4 guests", "₹6,500", "beach"], ["Garden Room", "2 guests", "₹3,200", "garden"]] as const).map(([name, guests, price, scene]) => (
            <li key={name}>
              <HomeScene kind={scene} className="aspect-[4/3] w-full rounded-xl" />
              <span className="mt-2 block font-semibold">{name}</span>
              <span className="block text-sm text-muted-foreground">{guests}</span>
              <span className="block text-sm"><b className="tabular-nums">{price}</b> a night</span>
            </li>
          ))}
        </ul>
      </div>
    </ScreenFrame>
  );
}

export const FEATURE_SCREENS: Record<FeatureSlug, React.ReactNode> = {
  calendar: <CalendarScreen nights={8} />,
  "email-bookings": <ReviewScreen />,
  "calendar-sync": <LinksScreen />,
  "booking-website": <SiteScreen />,
  "walk-in-bookings": <BookingFormScreen />,
};

/** A second picture for the feature's own page, where one adds something. */
export const FEATURE_EXTRA: Partial<Record<FeatureSlug, React.ReactNode>> = {
  calendar: <TodayScreen />,
};
