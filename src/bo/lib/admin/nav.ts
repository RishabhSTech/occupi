import {
  BarChart3, Building2, CalendarDays, CircleHelp, CreditCard, Globe, LayoutDashboard, MessageSquare,
  Plug, Receipt, FileText, Settings, Share2, Sparkles, Star, Tags, Users, Wallet, Wrench, BadgeIndianRupee, UserCog,
} from "lucide-react";
import type { RoleName } from "@/bo/lib/types";
import { EXTRA_INCOME_ROLES, INVENTORY_ROLES, LISTING_ROLES, SETTINGS_ROLES } from "@/bo/lib/auth/roles";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: RoleName[];
  /** Shows the whole portfolio, so hidden from property-scoped staff. */
  portfolio?: boolean;
  /** What the screen is for, in a beginner's words. The first-visit walk reads it. */
  help: string;
};

/** Everyone in the back office except cleaners, whose login is task-only. */
const OFFICE: RoleName[] = ["SUPER_ADMIN", "ADMIN", "MANAGER", "FINANCE", "OPERATIONS", "MARKETING"];
const FINANCE: RoleName[] = ["SUPER_ADMIN", "ADMIN", "FINANCE"];
const OWNER_AND_MANAGER: RoleName[] = ["SUPER_ADMIN", "ADMIN", "MANAGER"];

export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin", label: "Home", icon: LayoutDashboard, roles: OFFICE, portfolio: true, help: "Money, occupancy, arrivals and anything that needs you today." },
  { href: "/admin/calendar", label: "Calendar", icon: CalendarDays, roles: OFFICE, help: "Every night of every home. Tap an empty night to book it." },
  { href: "/admin/reservations", label: "Bookings", icon: Tags, roles: OFFICE, help: "All your bookings. Add a phone call or walk-in, change it or cancel it." },
  { href: "/admin/guests", label: "Guests", icon: Users, roles: OFFICE, portfolio: true, help: "Everyone who has stayed, with their phone, email and past visits." },
  { href: "/admin/properties", label: "Properties", icon: Building2, roles: OFFICE, help: "Add each home, its photos and details, and put it live." },
  { href: "/admin/pricing", label: "Pricing", icon: Sparkles, roles: INVENTORY_ROLES, portfolio: true, help: "Nightly rates, weekend and festival prices." },
  { href: "/admin/integrations", label: "Booking sites", icon: Plug, roles: INVENTORY_ROLES, portfolio: true, help: "Link Airbnb, Booking.com and Agoda so a night is never sold twice." },
  { href: "/admin/site", label: "Your website", icon: Globe, roles: OWNER_AND_MANAGER, portfolio: true, help: "Your own booking website. Guest requests arrive here." },
  { href: "/admin/reviews", label: "Reviews", icon: Star, roles: LISTING_ROLES, portfolio: true, help: "Keep your guest reviews in one place and reply to them." },
  { href: "/admin/finance", label: "Finance", icon: CreditCard, roles: FINANCE, portfolio: true, help: "Profit and loss for every home, budgets and money recovered." },
  { href: "/admin/finance/statement", label: "Statement", icon: FileText, roles: FINANCE, portfolio: true, help: "Each month's money in and out, line by line, like a bank statement." },
  { href: "/admin/finance/expenses", label: "Expenses", icon: Receipt, roles: ["SUPER_ADMIN", "ADMIN", "FINANCE", "MANAGER", "OPERATIONS", "CLEANER"], help: "Log every bill as you pay it." },
  { href: "/admin/finance/extra-income", label: "Extra income", icon: Wallet, roles: EXTRA_INCOME_ROLES, help: "Money that is not a stay, like an extra mattress." },
  { href: "/admin/stakeholders", label: "Owners", icon: BadgeIndianRupee, roles: FINANCE, portfolio: true, help: "Home owners and investors, and their share." },
  { href: "/admin/operations", label: "Cleaning", icon: Wrench, help: "Turnover cleaning, your cleaners and repairs." },
  { href: "/admin/messages", label: "Messages", icon: MessageSquare, roles: OFFICE, portfolio: true, help: "Website requests, booking emails and messages you have logged." },
  { href: "/admin/analytics", label: "Reports", icon: BarChart3, roles: OFFICE, portfolio: true, help: "Occupancy, average rate and which booking site earns most." },
  { href: "/admin/users", label: "Team", icon: UserCog, roles: ["SUPER_ADMIN"], help: "Give your staff their own sign-in." },
  { href: "/admin/share", label: "Share", icon: Share2, roles: OFFICE, help: "Your booking link and QR code." },
  { href: "/admin/billing", label: "Billing", icon: CreditCard, roles: ["SUPER_ADMIN"], help: "Your Occupi plan and invoices." },
  { href: "/admin/settings", label: "Settings", icon: Settings, roles: SETTINGS_ROLES, portfolio: true, help: "Your business details and connections." },
  { href: "/admin/help", label: "How to use", icon: CircleHelp, roles: OFFICE, help: "Step by step, and test data to practise with." },
];

export function visibleNavFor(role: RoleName, scoped = false): AdminNavItem[] {
  return ADMIN_NAV.filter((item) => (!item.roles || item.roles.includes(role)) && !(scoped && item.portfolio));
}

export type MobileTab = { href: string; label: string; icon: typeof LayoutDashboard; exact?: boolean };

/**
 * Bottom-bar tabs either side of the centre "+" button. Cleaners get just
 * their two screens; everyone else gets the places they live in.
 */
export function mobileTabsFor(role: RoleName, scoped = false): { left: MobileTab[]; right: MobileTab[]; more: boolean } {
  if (role === "CLEANER") {
    return {
      left: [{ href: "/admin/operations", label: "Tasks", icon: Wrench }],
      right: [{ href: "/admin/finance/expenses", label: "Expenses", icon: Receipt }],
      more: false,
    };
  }
  return {
    left: [
      scoped ? { href: "/admin/calendar", label: "Calendar", icon: CalendarDays } : { href: "/admin", label: "Home", icon: LayoutDashboard, exact: true },
      { href: "/admin/reservations", label: "Bookings", icon: Tags },
    ],
    right: [{ href: "/admin/calendar", label: "Calendar", icon: CalendarDays }],
    more: true,
  };
}

export function isActivePath(pathname: string, href: string, exact?: boolean) {
  if (exact || href === "/admin") return pathname === href;
  if (href === "/admin/finance") {
    return pathname.startsWith(href) && !["expenses", "extra-income", "statement"].some((page) => pathname.startsWith(`${href}/${page}`));
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
