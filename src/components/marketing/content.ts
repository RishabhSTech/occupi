import { CalendarDays, Globe, Inbox, type LucideIcon, Phone, Share2, Users } from "lucide-react";

/** Only what the product does today. `limits` is shown on the page, so a host knows before signing up. */
export type Feature = {
  slug: string;
  name: string;
  icon: LucideIcon;
  summary: string;
  title: string;
  lead: string;
  points: [string, string][];
  example: string[];
  limits: string[];
};

export const FEATURES: Feature[] = [
  {
    slug: "unified-calendar",
    name: "One calendar",
    icon: CalendarDays,
    summary: "Every night of every property, coloured by where the booking came from.",
    title: "One calendar for every night you sell",
    lead: "See who is in which home, and which nights are still open, without opening another app.",
    points: [
      ["A timeline per property", "Bookings from every source sit side by side, each labelled."],
      ["A Today screen", "Arrivals, departures, who is staying and the next seven nights."],
      ["Block any date", "Maintenance, a family visit or a deep clean, closed in a few taps."],
      ["Calendar links both ways", "Read the iCal link of another site, and give it yours."],
    ],
    example: ["Fri 14: Priya, Airbnb, arrives", "Sat 15: Priya, Airbnb", "Sun 16: open", "Mon 17: blocked for painting"],
    limits: ["Other sites' calendar links are read about every 20 minutes.", "Other sites read your link on their own schedule, which can take a few hours."],
  },
  {
    slug: "email-bookings",
    name: "Bookings from email",
    icon: Inbox,
    summary: "Airbnb, Booking.com and Agoda confirmation emails become bookings.",
    title: "The confirmation email does the typing",
    lead: "Connect the inbox your booking emails go to. Occupi reads them and fills the calendar.",
    points: [
      ["Checked about every 5 minutes", "New confirmations turn into bookings with guest, dates and amount where the email states them."],
      ["Cancellations free the dates", "A cancellation email opens the nights again."],
      ["Unsure ones wait for you", "If an email is unclear, it goes on a list for you to check instead of being guessed."],
      ["Only booking senders", "Occupi searches for mail from Airbnb, Booking.com and Agoda, and leaves the rest alone."],
    ],
    example: ["From: Airbnb", "Subject: Reservation confirmed", "Guest: Priya, 2 adults", "14 to 16 March, added to calendar"],
    limits: ["Works with emails from Airbnb, Booking.com and Agoda.", "You connect with an app password over IMAP.", "An AI model reads the email text, so check the details of important bookings."],
  },
  {
    slug: "booking-website",
    name: "Your booking website",
    icon: Globe,
    summary: "A page for every property on your own address. 0% commission.",
    title: "A booking website that is yours",
    lead: "Every host gets a site at their own address, with photos, prices, rules and open dates.",
    points: [
      ["Your name and colour", "Set your brand colour and the site follows it."],
      ["A page per property", "Photos, amenities, house rules and cancellation policy."],
      ["Real availability", "Guests see the nights that are actually open and the price for them."],
      ["Enquiries to you", "A guest sends dates and details. You confirm and collect payment."],
    ],
    example: ["sample-villa.occupi.app", "Sleeps 6, 3 bedrooms", "14 to 16 March: available", "Send enquiry"],
    limits: ["Guests do not pay online yet.", "Up to 12 photos per property, uploaded from your phone or computer.", "Custom domains are not available yet."],
  },
  {
    slug: "offline-bookings",
    name: "Phone and walk-in bookings",
    icon: Phone,
    summary: "Put WhatsApp, phone and walk-in guests on the same calendar.",
    title: "The WhatsApp booking belongs on the calendar too",
    lead: "Add a booking yourself in a few fields, and those nights close like any other.",
    points: [
      ["Quick to add", "Property, dates, guest and you are done."],
      ["Price worked out for you", "The total is calculated from your rates before you save."],
      ["No silent double booking", "Occupi refuses to save a booking over nights already taken."],
      ["Kept with the guest", "The stay sits in your reservations list with its status."],
    ],
    example: ["Arjun, WhatsApp", "4 guests, 2 nights", "Total worked out: Rs 13,000", "Saved, dates closed"],
    limits: ["Occupi records the booking. It does not collect the money."],
  },
  {
    slug: "team",
    name: "Team and owners",
    icon: Users,
    summary: "Give your caretaker the calendar and property owners a read-only view.",
    title: "Let your team help without handing over the keys",
    lead: "Add people by email. Each role sees only what it needs.",
    points: [
      ["Manager", "Runs properties, bookings and calendars with you."],
      ["Staff", "Sees the calendar and handles reservations and blocked dates."],
      ["Property owner", "A read-only view for the owners whose homes you manage, on Pro."],
      ["Sign in by email code", "No shared password to leak."],
    ],
    example: ["You: owner", "Ramesh: staff, calendar and bookings", "Mrs Rao: property owner, view only"],
    limits: ["The owner view is part of Pro.", "Each plan has a team member limit."],
  },
  {
    slug: "share",
    name: "Share and refer",
    icon: Share2,
    summary: "A link, a WhatsApp message and a QR code for your guests.",
    title: "Turn past guests into direct bookings",
    lead: "Your booking link is ready to send, print or stick on the fridge.",
    points: [
      ["QR code", "Print it for the front door or the welcome card."],
      ["WhatsApp in one tap", "A message with your link is written for you."],
      ["See what you kept", "Direct revenue over 90 days, with an estimate of fees avoided."],
      ["Invite a host", "When a host you invite joins, you get a free month, confirmed by our team."],
    ],
    example: ["Book Sample Villa directly:", "sample-villa.occupi.app", "Scan the QR at the door"],
    limits: ["The fees-avoided figure is an estimate, not an invoice."],
  },
];

export type Audience = { slug: string; title: string; lead: string; needs: [string, string][]; features: string[] };

export const AUDIENCES: Audience[] = [
  {
    slug: "solo-hosts",
    title: "For the host who does it all",
    lead: "One or two homes, your phone, and guests messaging while you cook. Occupi keeps the diary so you don't have to.",
    needs: [
      ["You answer everything yourself", "The Today screen tells you who arrives and who leaves."],
      ["You fear a double booking", "Every source lands on one calendar."],
      ["You want repeat guests back", "Send them your own link and keep the whole fee."],
    ],
    features: ["unified-calendar", "email-bookings", "booking-website", "share"],
  },
  {
    slug: "managers",
    title: "For managers with up to ten homes",
    lead: "Staff on site, owners asking how their home is doing, and more bookings than one head can hold.",
    needs: [
      ["Your caretaker needs the dates", "Staff access shows the calendar and bookings, not your settings."],
      ["Owners want to check in", "Give each a read-only view on Pro."],
      ["Every home needs a face", "Each property gets its own page under your brand."],
    ],
    features: ["unified-calendar", "team", "booking-website", "offline-bookings"],
  },
];
