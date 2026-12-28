/** Shared shapes for reading a host's mailbox. The IMAP client implements MailFetcher; tests inject fakes. */
export type ImapCredentials = { host: string; port: number; secure: boolean; user: string; pass: string };

export type InboundEmail = {
  messageId: string;
  from: string;
  subject: string;
  text: string;
  receivedAt: Date;
};

export type LoginResult = { ok: true } | { ok: false; error: string };

export interface MailFetcher {
  fetchNew(creds: ImapCredentials, since: Date): Promise<InboundEmail[]>;
  testLogin(creds: ImapCredentials): Promise<LoginResult>;
}
