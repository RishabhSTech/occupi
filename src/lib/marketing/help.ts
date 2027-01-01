import { ArrowUpCircle, BellRing, CalendarPlus, CheckCheck, ClipboardPaste, Copy, Gauge, House, ImagePlus, Inbox, KeyRound, Link2, ListChecks, MessageCircle, Palette, PlugZap, ReceiptText, Repeat, Rocket, type LucideIcon } from "lucide-react";

import { DIRECT_PRICE_PAISE, PRO_PRICE_PAISE, rupees, withGst } from "@/lib/billing/plans";

/* Help articles. Each step names the screen and button as they appear in the app. */

export type HelpArticle = {
  slug: string;
  short: string;
  title: string;
  intro: string;
  icon: LucideIcon;
  steps: { title: string; body: string; icon: LucideIcon }[];
  notes: string[];
};

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: "connect-booking-email",
    icon: Inbox,
    short: "Connect your email",
    title: "Connect the inbox your bookings arrive in",
    intro: "Part of the Pro plan. Occupi reads confirmation emails from Airbnb, Booking.com and Agoda. It needs a mailbox where those arrive.",
    steps: [
      { title: "Pick the mailbox", icon: Inbox, body: "Use the address the travel sites already write to. If they write to several, set up automatic forwarding into one. Forwarding by hand does not work, because it changes who the email is from." },
      { title: "Create an app password", icon: KeyRound, body: "An app password is a separate password your mail provider makes for one app. In Gmail, turn on 2-Step Verification in your Google Account, then search for App passwords." },
      { title: "Enter it in Occupi", icon: PlugZap, body: "Open Inbox and calendars. Enter the email address, the IMAP server (for Gmail, imap.gmail.com with port 993) and the app password, then press Connect inbox. Occupi tries the login first and saves nothing if it fails." },
      { title: "Check what needs a look", icon: ListChecks, body: "Emails Occupi was not sure about are listed on the same screen with the reason. Naming a home in Occupi the way it is named on the travel site helps it match." },
    ],
    notes: ["The first check looks back 30 days.", "Pressing Disconnect removes the stored password."],
  },
  {
    slug: "sync-calendars",
    icon: Repeat,
    short: "Link calendars",
    title: "Link your calendars in both directions",
    intro: "Do this once for each home on each site. It takes two copy and paste steps.",
    steps: [
      { title: "Copy the site's link", icon: Copy, body: "In the listing's calendar settings on Airbnb, Booking.com or Agoda, find the option to export the calendar and copy the link." },
      { title: "Paste it into Occupi", icon: ClipboardPaste, body: "Open Inbox and calendars, choose the home, choose the site, paste the link and press Add calendar. It must start with https." },
      { title: "Copy Occupi's link for that site", icon: Link2, body: "Under Links to paste into travel sites, press Create link for the same home and site, then copy it." },
      { title: "Paste it into the site", icon: Repeat, body: "In the same calendar settings, find the option to import a calendar and paste Occupi's link." },
    ],
    notes: ["Use each link only on the site it was made for. It leaves out that site's own bookings.", "Travel sites can take a few hours to read a link. Check the other calendars yourself for a booking made at very short notice."],
  },
  {
    slug: "publish-your-property",
    icon: House,
    short: "Publish a home",
    title: "Add a home and put it on your site",
    intro: "A home stays private as a draft until you make it live. Your first home is free for its first month.",
    steps: [
      { title: "Add the home", icon: House, body: "Open Properties and fill in the name, city, state, how many guests it sleeps and the nightly price." },
      { title: "Add photos and details", icon: ImagePlus, body: "Open the home in Properties. On Overview, add up to 12 photos and write a tagline. On Listing, choose amenities, house rules and your cancellation policy." },
      { title: "Set your branding", icon: Palette, body: "Open Booking site and set the business name, colour, phone, email and WhatsApp number." },
      { title: "Make it live", icon: Rocket, body: "Open the home in Properties and set its status to Live. It shows on your booking site. Your first home is free for a month. Another home is paid for first: ask from Billing." },
    ],
    notes: [`Each live home is ${rupees(DIRECT_PRICE_PAISE)} a month plus GST on Direct, or ${rupees(PRO_PRICE_PAISE)} on Pro. Your first home is free for its first month. Drafts cost nothing.`],
  },
  {
    slug: "handle-enquiries",
    icon: BellRing,
    short: "Booking requests",
    title: "Answer a booking request",
    intro: "A guest on your site picks dates and sends a request. Nothing is charged.",
    steps: [
      { title: "See the request", icon: BellRing, body: "The Today screen shows how many are new. Open Booking site to read the guest's name, phone, dates and message." },
      { title: "Talk to the guest", icon: MessageCircle, body: "Call or message them, agree the price and collect payment the way you usually do." },
      { title: "Put it on the calendar", icon: CalendarPlus, body: "Press Add a booking and enter the dates. This closes those nights on your site and your calendar links." },
      { title: "Mark it handled", icon: CheckCheck, body: "Press Mark handled so it leaves the list." },
    ],
    notes: ["A request does not hold the dates. Only a booking on your calendar does."],
  },
  {
    slug: "plans-and-billing",
    icon: ReceiptText,
    short: "Price and billing",
    title: "Price, payment and invoices",
    intro: "Your first home is free for its first month. After that you pay a monthly price for each live home.",
    steps: [
      { title: "Check your usage", icon: Gauge, body: "Open Billing to see your plan, how many live homes you have paid for and, on Pro, how many booking emails were read this month." },
      { title: "Ask to pay", icon: ArrowUpCircle, body: "Before your free month ends, or to add a second home, say how many homes you want live and press Ask to pay. Our team contacts you and confirms your payment. There is no online checkout yet." },
      { title: "Get your invoice", icon: ReceiptText, body: "Every payment has a GST invoice, listed on the Billing screen." },
    ],
    notes: [
      `For each live home, a month: ${rupees(DIRECT_PRICE_PAISE)} plus GST (${rupees(withGst(DIRECT_PRICE_PAISE))} with GST) on Direct, or ${rupees(PRO_PRICE_PAISE)} plus GST (${rupees(withGst(PRO_PRICE_PAISE))} with GST) on Pro.`,
      "Pro adds the booking inbox and suggested prices. Change plan from Billing: until you pay you switch yourself, after that our team moves you.",
      "The free month is one per host and starts when your first home goes live. Nothing is charged by itself. With no payment 7 days after it ends, the home is hidden from your public site until you pay.",
      "Stopping payment deletes nothing. Your homes are hidden from your public site until you pay again.",
    ],
  },
];

export const helpBySlug = (slug: string) => HELP_ARTICLES.find((a) => a.slug === slug);
