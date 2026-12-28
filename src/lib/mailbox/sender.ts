import type { BookingSource } from "@prisma/client";
import type { SearchObject } from "imapflow";

/** Known sender domains per OTA. Deliberately conservative so a source is never misattributed. */
const SOURCE_DOMAINS: { source: BookingSource; domains: string[] }[] = [
  { source: "AIRBNB", domains: ["airbnb.com", "mail.airbnb.com"] },
  { source: "BOOKING_COM", domains: ["booking.com", "message.booking.com"] },
  { source: "AGODA", domains: ["agoda.com", "mail.agoda.com"] },
];

export function sourceFromAddress(address: string): BookingSource | null {
  const match = address.match(/@([\w.-]+)/);
  const domain = match?.[1]?.toLowerCase().replace(/\.+$/, "");
  if (!domain) return null;
  for (const entry of SOURCE_DOMAINS) {
    if (entry.domains.some((d) => domain === d || domain.endsWith(`.${d}`))) return entry.source;
  }
  return null;
}

/** IMAP SEARCH: any known OTA sender domain, received since the date. */
export function buildImapSearchQuery(since: Date): SearchObject {
  return { since, or: SOURCE_DOMAINS.flatMap((e) => e.domains).map((domain) => ({ from: domain })) };
}
