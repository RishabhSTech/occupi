import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Privacy | Occupi", description: "What Occupi stores and why." };

const SECTIONS: [string, string[]][] = [
  ["What we store", ["Your email address, business name and team members, and your password in a scrambled form that cannot be read back.", "Your properties, prices, photos, bookings and blocked dates.", "Guest details in bookings and enquiries, such as name, email and phone.", "If you connect an inbox: the address, the app password in encrypted form, and for each booking email its sender, subject and the details read from it."]],
  ["Booking emails", ["Occupi searches your inbox for messages from Airbnb, Booking.com and Agoda.", "The text of those messages is sent to Anthropic, an AI provider, to read out the booking details.", "You can disconnect the inbox at any time. The stored password is then erased."]],
  ["Why we use it", ["To run your calendar and booking site, to send sign-in codes and service messages, and to bill you. We do not sell your data."]],
  ["Cookies", ["One cookie keeps you signed in. We set no advertising cookies."]],
  ["Your guests", ["You decide why guest details are collected; we hold them for you. Tell your guests how you use them."]],
  ["Your choices", ["Ask us to show, correct or delete your data through the contact page."]],
];

export default function PrivacyPage() {
  return <LegalPage title="Privacy" lead="What Occupi stores, why, and who else handles it." sections={SECTIONS} />;
}
