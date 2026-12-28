/* What each feature page says. Every line describes something the app does today. */

export type FeatureSlug = "calendar" | "email-bookings" | "calendar-sync" | "booking-website" | "walk-in-bookings";

export type Feature = {
  slug: FeatureSlug;
  name: string;
  title: string;
  intro: string;
  summary: string;
  details: { title: string; body: string }[];
  limits: string[];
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
    details: [
      { title: "A bar for every stay", body: "Homes and rooms run down the side, nights run across. Tap a stay to see the guest, the dates, the phone number and the total." },
      { title: "Free nights show the price", body: "Tap an empty night and the booking form opens with the home and date already filled in." },
      { title: "Today, for the person on site", body: "Arrivals, departures, who is staying, how many of the next seven nights are booked and how many new requests are waiting." },
      { title: "Made for a phone", body: "The home names stay pinned while you swipe through dates, and Today, Calendar and Reservations sit at the bottom of the screen." },
    ],
    limits: ["Occupi does not change prices on Airbnb, Booking.com or Agoda. Set those on each site.", "It runs in the browser. There is no app store download."],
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
    details: [
      { title: "New bookings appear by themselves", body: "Guest name, dates, number of guests and your payout, when the email states them, go straight onto the right home." },
      { title: "Changes and cancellations follow", body: "If the dates move, the stay moves. If a guest cancels, the nights open again." },
      { title: "It asks when it is unsure", body: "An email it cannot read with confidence, or cannot match to one of your homes, waits in a list with the reason. Your calendar is left alone." },
      { title: "No silent double bookings", body: "If an email is for nights that are already taken, nothing is overwritten. The clash is flagged for you to sort out." },
    ],
    limits: [
      "It needs a mailbox with IMAP access and an app password.",
      "The text of emails from those three sites is sent to an AI model (Claude, by Anthropic) to pick out the booking details.",
      "Free reads 100 booking emails a month, Pro 1,500.",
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
    details: [
      { title: "Their nights come in", body: "Paste a site's calendar link into Occupi. Nights booked or blocked there show up on your calendar." },
      { title: "Your nights go out", body: "Copy the link Occupi makes for that site and paste it back. Direct bookings, blocked nights and other sites' stays close there." },
      { title: "No echoes", body: "Each site gets its own link, which leaves out that site's own bookings, so a stay never bounces back to where it came from." },
      { title: "You can see it working", body: "Every link shows when it was last read and what went wrong if it failed. Occupi emails you when one keeps failing." },
    ],
    limits: [
      "This is not a live channel connection. Each travel site reads calendar links on its own schedule, which can take hours.",
      "Calendar links carry dates only. They do not carry prices, guest names or payments.",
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
    details: [
      { title: "Your name and colour", body: "The site carries your business name, tagline and brand colour, with your phone, email and a WhatsApp button." },
      { title: "A page for every home", body: "Photos, what the place offers, house rules, cancellation policy and the area. The exact address is shared only after you confirm." },
      { title: "Honest dates and prices", body: "Booked nights are greyed out, and guests see the nightly price, cleaning fee, taxes and total before they ask." },
      { title: "A link and QR code to share", body: "Copy it, send it on WhatsApp or print the QR code for the front desk." },
    ],
    limits: [
      "Guests cannot pay online yet. They send a request, and you confirm and collect payment.",
      "Photos are added as links to images you already host. Uploading from your phone is not built yet.",
      "Free sites show a small \"Powered by Occupi\" line. Pro removes it.",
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
    details: [
      { title: "A short form", body: "Home, dates, guest name and number. That is enough." },
      { title: "The price worked out", body: "See the nights, cleaning fee, tax and total before you save, so you can quote while the guest is still on the line." },
      { title: "No overlaps", body: "Occupi will not save a booking on nights that are already taken." },
      { title: "Block nights", body: "Close dates for repairs, deep cleaning or your own family, with a note saying why." },
    ],
    limits: ["Occupi records the booking. It does not collect the money."],
    questions: [["Do these count as direct bookings?", "Yes. They show in the direct colour, and Occupi takes no commission on them."]],
    help: { slug: "sync-calendars", label: "How to close these dates elsewhere" },
  },
];

export const featureBySlug = (slug: string) => FEATURES.find((f) => f.slug === slug);
