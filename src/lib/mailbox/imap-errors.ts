type ImapLikeError = Error & {
  code?: string;
  authenticationFailed?: boolean;
  responseText?: string;
  errors?: unknown[];
};

/** True when the server rejected the username/password: retrying will not help. */
export function isImapAuthFailure(error: unknown): boolean {
  return !!error && typeof error === "object" && (error as ImapLikeError).authenticationFailed === true;
}

/**
 * Human-readable reason for an IMAP failure. Node reports a failed multi-address connect as an
 * AggregateError with an EMPTY message, and imapflow puts the server's own words in responseText.
 */
export function describeImapError(error: unknown): string {
  if (!(error instanceof Error)) return "unknown error";
  const err = error as ImapLikeError;
  const parts: string[] = [];
  if (err.authenticationFailed) parts.push("the mailbox rejected the email/password");
  if (err.message) parts.push(err.message);
  if (err.responseText && err.responseText !== err.message) parts.push(err.responseText);
  if (err.code) parts.push(`(${err.code})`);
  if (Array.isArray(err.errors)) {
    const inner = err.errors
      .map((e) => (e && typeof e === "object" ? ((e as ImapLikeError).code ?? (e as Error).message) : String(e)))
      .filter(Boolean);
    if (inner.length) parts.push(`network: ${[...new Set(inner)].join(", ")}`);
  }
  return (parts.join(" ").trim() || "connection failed with no reason given (network timeout?)").slice(0, 300);
}
