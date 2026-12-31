import { Activity, Building2, CircleHelp, IndianRupee, LayoutDashboard, ServerCog } from "lucide-react";

export const PLATFORM_NAV = [
  { href: "/platform", label: "Home", short: "Home", icon: LayoutDashboard },
  { href: "/platform/businesses", label: "Businesses", short: "Hosts", icon: Building2 },
  { href: "/platform/money", label: "Money", short: "Money", icon: IndianRupee },
  { href: "/platform/activity", label: "Activity", short: "Activity", icon: Activity },
  { href: "/platform/system", label: "System", short: "System", icon: ServerCog },
  { href: "/platform/help", label: "How to use", short: "Help", icon: CircleHelp },
];

/** The first-visit walk, in the order a new super admin needs the screens. */
export const PLATFORM_WALK = [
  { title: "Welcome to your super admin panel", text: "A one-minute walk through the screens you run Occupi from." },
  { target: "/platform", title: "Start here every morning", text: "Home lists who to chase first: payment requests, ending plans and broken syncing." },
  { target: "/platform/businesses", title: "Every business on Occupi", text: "Open one to see its setup, record a payment, give access or suspend it." },
  { target: "/platform/money", title: "What you have collected", text: "Invoices, GST for the year, renewals coming up and a file for your accountant." },
  { target: "/platform/activity", title: "What has been done", text: "Every payment, plan change and suspension, with who did it." },
  { target: "/platform/system", title: "Is everything switched on?", text: "Shows which settings are missing and who can open this panel." },
  { title: "You are ready", text: "Turn on Sample data, at the top or under Help, to practise on made-up businesses. Nothing is saved." },
];
