import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Terms | Occupi", description: "The terms for using Occupi." };

const SECTIONS: [string, string[]][] = [
  ["The service", ["Occupi is software for managing stays: a calendar, booking records and a booking website.", "It is not a travel agent and is not a party to any stay between you and a guest."]],
  ["Your part", ["Give accurate information about your property and prices.", "Hold the permissions and registrations your stay needs, and pay your own taxes.", "Keep access to your email account safe, since sign-in codes go to it, and keep your password to yourself."]],
  ["Calendar sync", ["Sync works through emails and iCal links and is not instant. Check important dates, as Occupi cannot promise there will never be a double booking."]],
  ["Money", ["Guests pay you directly. Occupi takes no commission.", "Each live property is billed monthly, plus GST. If you stop paying, your properties are hidden from your public site and nothing is deleted."]],
  ["Ending", ["You may stop using Occupi at any time. We may suspend an account that breaks these terms or the law."]],
];

export default function TermsPage() {
  return <LegalPage title="Terms" lead="The plain version of what you and Occupi agree to." sections={SECTIONS} />;
}
