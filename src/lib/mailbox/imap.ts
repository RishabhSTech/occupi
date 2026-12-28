import "server-only";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { describeImapError } from "./imap-errors";
import { buildImapSearchQuery } from "./sender";
import type { ImapCredentials, InboundEmail, MailFetcher } from "./types";

function makeClient(creds: ImapCredentials, extra?: Partial<ConstructorParameters<typeof ImapFlow>[0]>) {
  return new ImapFlow({
    host: creds.host,
    port: creds.port,
    secure: creds.secure,
    auth: { user: creds.user, pass: creds.pass },
    logger: false,
    // Node tries each address of a host but by default allows only 250ms per attempt, which a far-away
    // server can exceed, giving an AggregateError with an empty message.
    tls: { autoSelectFamilyAttemptTimeout: 5000 } as Record<string, unknown>,
    ...extra,
  });
}

/** The real mailbox reader: IMAP over TLS. Thin on purpose; everything around it is tested with fakes. */
export const imapFetcher: MailFetcher = {
  async testLogin(creds) {
    const client = makeClient(creds, { verifyOnly: true });
    try {
      await client.connect();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: describeImapError(error) };
    }
  },

  async fetchNew(creds, since) {
    const client = makeClient(creds);
    const results: InboundEmail[] = [];
    await client.connect();
    try {
      const lock = await client.getMailboxLock("INBOX");
      try {
        const uids = await client.search(buildImapSearchQuery(since), { uid: true });
        if (!uids || uids.length === 0) return results;
        for await (const message of client.fetch(uids, { source: true }, { uid: true })) {
          if (!message.source) continue;
          const parsed = await simpleParser(message.source);
          results.push({
            messageId: parsed.messageId ?? `${creds.user}:uid-${message.uid}`,
            from: parsed.from?.value[0]?.address ?? parsed.from?.text ?? "",
            subject: parsed.subject ?? "",
            text: parsed.text ?? "",
            receivedAt: parsed.date ?? new Date(),
          });
        }
      } finally {
        lock.release();
      }
    } finally {
      await client.logout().catch(() => client.close());
    }
    return results;
  },
};
