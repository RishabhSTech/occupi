import type { MembershipRole } from "@prisma/client";

export type NavItem = { href: string; label: string; icon: "today" | "calendar" | "reservations" | "properties" | "site" | "inbox" | "share" | "team" | "billing"; mobile: boolean };

const ALL: NavItem[] = [
  { href: "/admin", label: "Today", icon: "today", mobile: true },
  { href: "/admin/calendar", label: "Calendar", icon: "calendar", mobile: true },
  { href: "/admin/reservations", label: "Reservations", icon: "reservations", mobile: true },
  { href: "/admin/properties", label: "Properties", icon: "properties", mobile: false },
  { href: "/admin/site", label: "Booking site", icon: "site", mobile: false },
  { href: "/admin/integrations", label: "Inbox and calendars", icon: "inbox", mobile: false },
  { href: "/admin/share", label: "Share", icon: "share", mobile: false },
  { href: "/admin/team", label: "Team", icon: "team", mobile: false },
  { href: "/admin/billing", label: "Billing", icon: "billing", mobile: false },
];

const BY_ROLE: Record<MembershipRole, string[]> = {
  OWNER: ALL.map((i) => i.href),
  MANAGER: ALL.map((i) => i.href).filter((href) => href !== "/admin/team"),
  STAFF: ["/admin", "/admin/calendar", "/admin/reservations", "/admin/integrations"],
  OWNER_PORTAL: ["/admin", "/admin/calendar", "/admin/reservations"],
};

/** The menu a role sees. Hiding is a convenience: every page still checks the role itself. */
export function navItemsFor(role: MembershipRole): NavItem[] {
  const allowed = new Set(BY_ROLE[role]);
  return ALL.filter((i) => allowed.has(i.href));
}
