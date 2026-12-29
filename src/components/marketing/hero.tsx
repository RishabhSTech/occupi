import { CalendarDemo } from "./calendar-demo";
import { ClaimForm } from "./claim-form";

export function Hero({ seatsLeft }: { seatsLeft: number | null }) {
  return (
    <section className="bg-muted">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 lg:grid-cols-[1fr_1.05fr] lg:py-20">
        <div className="min-w-0">
          <h1 className="text-4xl sm:text-5xl xl:text-6xl">Your bookings on one calendar. Your guests on your own site.</h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">Occupi reads your Airbnb, Booking.com and Agoda emails, keeps your dates straight, and gives your stay a booking page with 0% commission.</p>
          <div className="mt-7"><ClaimForm /></div>
          {seatsLeft !== null && seatsLeft > 0 && <p className="mt-4 text-sm font-medium">Founding price: {seatsLeft} of 100 places left.</p>}
        </div>
        <div className="min-w-0"><CalendarDemo /></div>
      </div>
    </section>
  );
}
