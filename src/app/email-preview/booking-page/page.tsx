/** Preview branch only, never merged. */
import { BookingConfirmation } from "@/components/site/booking-confirmation";
import { sampleStay } from "@/lib/email/guest";

export default function Page() {
  const host = { name: "Sunrise Stays", color: "#1f6f5c", phone: "+91 90000 00000", whatsapp: "919000000000", email: "hello@sunrise.example", siteUrl: "#" };
  return <BookingConfirmation stay={sampleStay({ name: "Lake House", place: "Assagao, Goa", address: "12 Lake Road, Assagao, Goa" })} host={host} status="CONFIRMED" />;
}
