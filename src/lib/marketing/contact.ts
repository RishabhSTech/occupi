/** Where walkthrough requests go. The address is only ever used on the server. */
export function contactRecipient(): string | null {
  const to = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || process.env.PLATFORM_ADMIN_EMAILS?.split(",")[0]?.trim();
  return to || null;
}

/** The form is shown only when a message could really be delivered. */
export function contactFormReady(): boolean {
  return !!contactRecipient() && (!!process.env.SMTP_HOST || process.env.NODE_ENV !== "production");
}
