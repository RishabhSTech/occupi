import { FEATURE_SCREENS } from "./feature-screens";
import { FeatureTabs } from "./feature-tabs";
import { CalendarScreen, TodayScreen } from "./screens";

export function Designed() {
  return (
    <section aria-labelledby="designed-title" className="bg-tint py-10 sm:py-16">
      <div className="wrap">
        <div className="on-deep rounded-[2rem] bg-night px-5 py-10 text-white sm:px-12 sm:py-14">
          <p className="eyebrow">Built for every host</p>
          <h2 id="designed-title" className="mt-3 max-w-2xl text-[2rem] sm:text-5xl">Whether you host one home <span className="accent">or ten</span></h2>
          <FeatureTabs
            tabs={[
              { id: "calendar", label: "Calendar", title: "Every home. Every night.", chips: ["All sources", "All homes"], points: ["A bar for each stay, coloured by source.", "Tap a free night to start a booking."], href: "/features/calendar", screen: <CalendarScreen nights={8} /> },
              { id: "email", label: "Booking emails", title: "The confirmation email is the booking.", chips: ["Pro plan", "Airbnb", "Booking.com", "Agoda"], points: ["New, changed and cancelled stays are picked up.", "Anything unclear waits for you, with the reason."], href: "/features/email-bookings", screen: FEATURE_SCREENS["email-bookings"] },
              { id: "links", label: "Calendar links", title: "Booked here, closed there.", chips: ["iCal", "Both ways"], points: ["Paste each site's link in, and yours back.", "Each link shows when it was last read."], href: "/features/calendar-sync", screen: FEATURE_SCREENS["calendar-sync"] },
              { id: "site", label: "Booking website", title: "Your name on the door.", chips: ["Your colour", "0% commission"], points: ["Guests see free nights and ask to book.", "You confirm, and they pay you."], href: "/features/booking-website", screen: FEATURE_SCREENS["booking-website"] },
              { id: "walkin", label: "Walk-ins", title: "The guest who phoned counts too.", chips: ["Quick form", "No overlaps"], points: ["Add it in a minute, with the price worked out.", "Those nights go out on your calendar links."], href: "/features/walk-in-bookings", screen: FEATURE_SCREENS["walk-in-bookings"] },
              { id: "today", label: "Today", title: "Your morning on one screen.", chips: ["Arrivals", "Departures"], points: ["Who arrives, who leaves and who is staying.", "New requests from your site show up here."], href: "/features/calendar", screen: <TodayScreen /> },
            ]}
          />
        </div>
      </div>
    </section>
  );
}
