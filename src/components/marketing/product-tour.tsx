import { ProductTabs } from "./product-tabs";
import { CalendarScreen, LinksScreen, ReviewScreen, TodayScreen } from "./screens";

export function ProductTour() {
  return (
    <section aria-labelledby="tour-title" className="wrap pb-16 sm:pb-24">
      <h2 id="tour-title" className="max-w-2xl text-3xl sm:text-[2.75rem]">The screens you work in</h2>
      <div className="mt-8">
        <ProductTabs
          tabs={[
            { id: "today", label: "Today", title: "Your morning, on one screen", body: "Who arrives, who leaves, who is staying, how full the next seven nights are, and any new request from your site.", href: "/features/calendar", more: "See the calendar and Today screen", screen: <TodayScreen /> },
            { id: "calendar", label: "Calendar", title: "Every home, every night", body: "One row per home or room. Each stay is a bar in the colour of where it came from, so you can tell at a glance.", href: "/features/calendar", more: "See how the calendar works", screen: <CalendarScreen /> },
            { id: "emails", label: "Booking emails", title: "What Occupi did with each email", body: "Clear bookings go straight on the calendar. Anything it is not sure about waits for you, with the reason written next to it.", href: "/features/email-bookings", more: "See how emails become bookings", screen: <ReviewScreen /> },
            { id: "links", label: "Calendar links", title: "Close dates on the other sites", body: "Paste each site's calendar link into Occupi, and Occupi's link into each site. It shows when every link was last read and tells you when one stops working.", href: "/features/calendar-sync", more: "See how calendar links work", screen: <LinksScreen /> },
          ]}
        />
      </div>
    </section>
  );
}
