import { Ban, BellRing, Bot, CalendarCheck, CalendarDays, CalendarPlus, CalendarX, ClipboardPaste, Copy, Globe, House, IndianRupee, Inbox, Link2, ListChecks, Lock, Mail, MessageCircle, Palette, Phone, QrCode, Repeat, ShieldCheck, Smartphone, Sun, Tag, TriangleAlert, type LucideIcon } from "lucide-react";

/* What each feature page says. Every line describes something the app does today. */

export type Step = { label: string; icon: LucideIcon; tone?: "airbnb" | "booking" | "agoda" | "direct" | "sun" | "deep" | "soft" };

export type FeatureSlug = "calendar" | "email-bookings" | "calendar-sync" | "booking-website" | "walk-in-bookings";

export type Feature = {
  slug: FeatureSlug;
  name: string;
  title: string;
  intro: string;
  summary: string;
  icon: LucideIcon;
  flow: Step[];
  details: { title: string; body: string; icon: LucideIcon }[];
  limits: { text: string; icon: LucideIcon }[];
  questions: [string, string][];
  help: { slug: string; label: string };
};

export const FEATURES: Feature[] = [
  {
    slug: "calendar",
    name: "Calendar and Today",
    title: "Every home and every night on one calendar",
    intro: "Airbnb, Booking.com, Agoda, your own site and the guest who phoned, side by side. Each stay wears the colour of where it came from.",
    summary: "One row per home or room, plus a Today screen for arrivals and departures.",
    icon: CalendarDays,
    flow: [{ label: "Every source", icon: Inbox, tone: "airbnb" }, { label: "One calendar", icon: CalendarDays, tone: "direct" }, { label: "Today's list", icon: Sun, tone: "sun" }],
    details: [
      { title: "A bar for every stay", body: "Tap it for guest, phone and total.", icon: CalendarCheck },
      { title: "Price on free nights", body: "Tap one to start a booking.", icon: IndianRupee },
      { title: "Today, at a glance", body: "Arrivals, departures and new requests.", icon: Sun },
      { title: "Made for a phone", body: "Home names stay put while you swipe.", icon: Smartphone },
    ],
    limits: [
      { text: "Prices on other sites stay yours to set", icon: Tag },
      { text: "Runs in the browser, no app store", icon: Globe },
    ],
    questions: [
      ["Can one home have several rooms?", "Each room is a unit with its own row on the calendar, so two rooms of one house can be booked separately."],
      ["How far ahead can I look?", "The calendar shows two weeks at a time, and you can move earlier or later as far as you like."],
    ],
    help: { slug: "publish-your-property", label: "How to add a home" },
  },
  {
    slug: "email-bookings",
    name: "Booking emails",
    title: "The confirmation email is the booking",
    intro: "Airbnb, Booking.com and Agoda already email you every reservation. Occupi reads those emails and keeps your calendar current, including changes and cancellations.",
    summary: "Confirmations, changes and cancellations read from your inbox.",
    icon: Mail,
    flow: [{ label: "Email arrives", icon: Mail, tone: "airbnb" }, { label: "Occupi reads it", icon: Bot, tone: "direct" }, { label: "Calendar filled", icon: CalendarCheck, tone: "sun" }],
    details: [
      { title: "New bookings", body: "Guest, dates and payout, when stated.", icon: CalendarPlus },
      { title: "Changes and cancels", body: "The stay moves or the nights reopen.", icon: Repeat },
      { title: "Asks when unsure", body: "It waits in a list with the reason.", icon: ListChecks },
      { title: "Flags clashes", body: "Nothing is overwritten.", icon: TriangleAlert },
    ],
    limits: [
      { text: "Needs IMAP and an app password", icon: Lock },
      { text: "An AI model (Claude, by Anthropic) reads those three senders' emails", icon: Bot },
      { text: "100 emails a month on Free, 1,500 on Pro", icon: Mail },
    ],
    questions: [
      ["Will it read my other email?", "No. It searches the inbox for mail sent by Airbnb, Booking.com and Agoda."],
      ["Does it reply to guests?", "No. Guest messages are flagged so you can answer them in the site's own app."],
    ],
    help: { slug: "connect-booking-email", label: "How to connect your email" },
  },
  {
    slug: "calendar-sync",
    name: "Calendar sync",
    title: "Booked here, closed there",
    intro: "Calendar links (iCal) pass booked nights between Occupi and the travel sites, in both directions, so the same night is not sold twice.",
    summary: "Two-way calendar links with Airbnb, Booking.com, Agoda and others.",
    icon: Repeat,
    flow: [{ label: "Booked here", icon: CalendarCheck, tone: "direct" }, { label: "Passed by link", icon: Link2, tone: "sun" }, { label: "Closed there", icon: Lock, tone: "deep" }],
    details: [
      { title: "Their nights come in", body: "Paste each site's calendar link.", icon: ClipboardPaste },
      { title: "Your nights go out", body: "Paste Occupi's link back.", icon: Copy },
      { title: "No echoes", body: "Each site gets its own link.", icon: ShieldCheck },
      { title: "You see failures", body: "Each link shows when it was read.", icon: BellRing },
    ],
    limits: [
      { text: "Not a live channel connection: sites can take hours", icon: TriangleAlert },
      { text: "Dates only, no prices or guest names", icon: CalendarX },
    ],
    questions: [
      ["Is this a channel manager?", "No. A channel manager connects to each site directly and costs much more. Occupi uses the calendar links every site already offers, together with your booking emails."],
      ["Can someone else see my link?", "Each link is long and unguessable, and it shows only which nights are taken. You can replace or switch off a link at any time."],
    ],
    help: { slug: "sync-calendars", label: "How to link calendars" },
  },
  {
    slug: "booking-website",
    name: "Booking website",
    title: "Your own booking site, 0% commission",
    intro: "Give past guests and your WhatsApp contacts one link. They see your homes, your photos and which nights are free, then ask to book.",
    summary: "A site with your name and colour, live availability and booking requests.",
    icon: Globe,
    flow: [{ label: "Share your link", icon: QrCode, tone: "sun" }, { label: "Guest picks dates", icon: CalendarDays, tone: "direct" }, { label: "You confirm", icon: MessageCircle, tone: "deep" }],
    details: [
      { title: "Your name and colour", body: "With phone, email and WhatsApp.", icon: Palette },
      { title: "A page per home", body: "Photos, rules and cancellation policy.", icon: House },
      { title: "Honest totals", body: "Taxes and fees shown up front.", icon: IndianRupee },
      { title: "Link and QR code", body: "For WhatsApp or the front desk.", icon: QrCode },
    ],
    limits: [
      { text: "Guests can't pay online yet", icon: IndianRupee },
      { text: "Photos are added as links, no upload yet", icon: ClipboardPaste },
      { text: "Free sites show a Powered by Occupi line", icon: Tag },
    ],
    questions: [
      ["Where is my site?", "At your own address, chosen when you sign up, such as yourname followed by the Occupi domain."],
      ["What happens when a guest asks to book?", "The request appears in your dashboard with their name, phone, dates and message."],
    ],
    help: { slug: "handle-enquiries", label: "How requests work" },
  },
  {
    slug: "walk-in-bookings",
    name: "Walk-in and phone bookings",
    title: "The guest who phoned belongs on the calendar too",
    intro: "Add a walk-in, a phone call or a WhatsApp booking in a minute, and those nights go out on your calendar links like any other.",
    summary: "Add bookings by hand and block nights for repairs or family.",
    icon: Phone,
    flow: [{ label: "Guest calls", icon: Phone, tone: "sun" }, { label: "Quick form", icon: ClipboardPaste, tone: "direct" }, { label: "Dates closed", icon: Lock, tone: "deep" }],
    details: [
      { title: "A short form", body: "Home, dates, name and number.", icon: ClipboardPaste },
      { title: "Price worked out", body: "Quote while they're on the line.", icon: IndianRupee },
      { title: "No overlaps", body: "Taken nights can't be saved.", icon: Ban },
      { title: "Block nights", body: "For repairs, cleaning or family.", icon: CalendarX },
    ],
    limits: [
      { text: "Records the booking, doesn't collect money", icon: IndianRupee },
    ],
    questions: [["Do these count as direct bookings?", "Yes. They show in the direct colour, and Occupi takes no commission on them."]],
    help: { slug: "sync-calendars", label: "How to close these dates elsewhere" },
  },
];

export const featureBySlug = (slug: string) => FEATURES.find((f) => f.slug === slug);
