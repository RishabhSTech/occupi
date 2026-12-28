/* Help articles. Each step names the screen and button as they appear in the app. */

export type HelpArticle = {
  slug: string;
  short: string;
  title: string;
  intro: string;
  steps: { title: string; body: string }[];
  notes: string[];
};

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: "connect-booking-email",
    short: "Connect your email",
    title: "Connect the inbox your bookings arrive in",
    intro: "Occupi reads confirmation emails from Airbnb, Booking.com and Agoda. It needs a mailbox where those arrive.",
    steps: [
      { title: "Pick the mailbox", body: "Use the address the travel sites already write to. If they write to several, set up automatic forwarding into one. Forwarding by hand does not work, because it changes who the email is from." },
      { title: "Create an app password", body: "An app password is a separate password your mail provider makes for one app. In Gmail, turn on 2-Step Verification in your Google Account, then search for App passwords." },
      { title: "Enter it in Occupi", body: "Open Inbox and calendars. Enter the email address, the IMAP server (for Gmail, imap.gmail.com with port 993) and the app password, then press Connect inbox. Occupi tries the login first and saves nothing if it fails." },
      { title: "Check what needs a look", body: "Emails Occupi was not sure about are listed on the same screen with the reason. Naming a home in Occupi the way it is named on the travel site helps it match." },
    ],
    notes: ["The first check looks back 30 days.", "Pressing Disconnect removes the stored password."],
  },
  {
    slug: "sync-calendars",
    short: "Link calendars",
    title: "Link your calendars in both directions",
    intro: "Do this once for each home on each site. It takes two copy and paste steps.",
    steps: [
      { title: "Copy the site's link", body: "In the listing's calendar settings on Airbnb, Booking.com or Agoda, find the option to export the calendar and copy the link." },
      { title: "Paste it into Occupi", body: "Open Inbox and calendars, choose the home, choose the site, paste the link and press Add calendar. It must start with https." },
      { title: "Copy Occupi's link for that site", body: "Under Links to paste into travel sites, press Create link for the same home and site, then copy it." },
      { title: "Paste it into the site", body: "In the same calendar settings, find the option to import a calendar and paste Occupi's link." },
    ],
    notes: ["Use each link only on the site it was made for. It leaves out that site's own bookings.", "Travel sites can take a few hours to read a link. Check the other calendars yourself for a booking made at very short notice."],
  },
  {
    slug: "publish-your-property",
    short: "Publish a home",
    title: "Add a home and put it on your site",
    intro: "A home stays private as a draft until you make it live.",
    steps: [
      { title: "Add the home", body: "Open Properties and fill in the name, city, state, how many guests it sleeps and the nightly price." },
      { title: "Add photos and details", body: "Press Photos and details. Paste up to 12 photo links (each starting with https), then write a tagline, one amenity per line, house rules and your cancellation policy." },
      { title: "Set your branding", body: "Open Booking site and set the business name, colour, phone, email and WhatsApp number." },
      { title: "Make it live", body: "Back in Properties, press Make live. The home now shows on your booking site." },
    ],
    notes: ["The Free plan allows one home. Pro allows up to ten."],
  },
  {
    slug: "handle-enquiries",
    short: "Booking requests",
    title: "Answer a booking request",
    intro: "A guest on your site picks dates and sends a request. Nothing is charged.",
    steps: [
      { title: "See the request", body: "The Today screen shows how many are new. Open Booking site to read the guest's name, phone, dates and message." },
      { title: "Talk to the guest", body: "Call or message them, agree the price and collect payment the way you usually do." },
      { title: "Put it on the calendar", body: "Press Add a booking and enter the dates. This closes those nights on your site and your calendar links." },
      { title: "Mark it handled", body: "Press Mark handled so it leaves the list." },
    ],
    notes: ["A request does not hold the dates. Only a booking on your calendar does."],
  },
  {
    slug: "plans-and-billing",
    short: "Plans and billing",
    title: "Plans, upgrades and invoices",
    intro: "Start on Free. Move to Pro when you add a second home.",
    steps: [
      { title: "Check your usage", body: "Open Billing to see how many homes and booking emails you have used this month." },
      { title: "Ask to upgrade", body: "Press Request upgrade. Our team contacts you, confirms your payment and switches you to Pro. There is no online checkout yet." },
      { title: "Get your invoice", body: "Every payment has a GST invoice, listed on the Billing screen." },
    ],
    notes: ["Moving back to Free deletes nothing. Homes over the limit are hidden from your public site until you upgrade again."],
  },
];

export const helpBySlug = (slug: string) => HELP_ARTICLES.find((a) => a.slug === slug);
