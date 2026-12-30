import type { MembershipRole } from "@prisma/client";

export type NavItem = {
  href: string;
  label: string;
  icon: "today" | "calendar" | "reservations" | "guests" | "properties" | "prices" | "site" | "inbox" | "earnings" | "share" | "billing";
  mobile: boolean;
  /** What this screen is for, in a beginner's words. Used by the guided walk and the How to use page. */
  help: string;
};

const ALL: NavItem[] = [
  { href: "/admin", label: "Home", icon: "today", mobile: true, help: "Who arrives, who leaves and who is staying today." },
  { href: "/admin/calendar", label: "Calendar", icon: "calendar", mobile: true, help: "Every night of every home. Click an empty night to book it, or close nights." },
  { href: "/admin/reservations", label: "Bookings", icon: "reservations", mobile: true, help: "All your bookings. Add one for a phone call or walk-in, change its dates or cancel it." },
  { href: "/admin/guests", label: "Guests", icon: "guests", mobile: false, help: "Everyone who has booked, with their phone and email." },
  { href: "/admin/properties", label: "Homes", icon: "properties", mobile: false, help: "Add each home, its photos and details, and put it live." },
  { href: "/admin/prices", label: "Prices", icon: "prices", mobile: false, help: "Charge more at weekends and set special prices for festivals." },
  { href: "/admin/site", label: "Booking site", icon: "site", mobile: false, help: "Your own website. Guests' requests arrive here." },
  { href: "/admin/integrations", label: "Connect Airbnb & more", icon: "inbox", mobile: false, help: "Link Airbnb, Booking.com and Agoda so a night is never sold twice." },
  { href: "/admin/earnings", label: "Earnings", icon: "earnings", mobile: false, help: "What your bookings are worth and how full your homes are." },
  { href: "/admin/share", label: "Share", icon: "share", mobile: false, help: "Your booking link and QR code to send to guests." },
  { href: "/admin/billing", label: "Billing", icon: "billing", mobile: false, help: "Your Occupi plan and invoices." },
];

const BY_ROLE: Record<MembershipRole, string[]> = {
  OWNER: ALL.map((i) => i.href),
  MANAGER: ALL.map((i) => i.href),
  STAFF: ["/admin", "/admin/calendar", "/admin/reservations", "/admin/guests", "/admin/integrations"],
  OWNER_PORTAL: ["/admin", "/admin/calendar", "/admin/reservations"],
};

/** The menu a role sees. Hiding is a convenience: every page still checks the role itself. */
export function navItemsFor(role: MembershipRole): NavItem[] {
  const allowed = new Set(BY_ROLE[role]);
  return ALL.filter((i) => allowed.has(i.href));
}
