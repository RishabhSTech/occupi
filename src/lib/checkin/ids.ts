/** Government ID types and numbers, ported from LKHS. Pure, so the form and the server agree. */
export const ID_TYPES = ["AADHAAR", "PASSPORT", "DRIVING_LICENCE", "VOTER_ID", "OTHER"] as const;
export type IdType = (typeof ID_TYPES)[number];

export const ID_TYPE_LABELS: Record<IdType, string> = {
  AADHAAR: "Aadhaar",
  PASSPORT: "Passport",
  DRIVING_LICENCE: "Driving licence",
  VOTER_ID: "Voter ID",
  OTHER: "Other government ID",
};

export const isIdType = (value: unknown): value is IdType => typeof value === "string" && (ID_TYPES as readonly string[]).includes(value);

/** What is kept for a typed number, or a message for the guest. Only the last 4 digits of an Aadhaar number are kept. */
export function parseIdNumber(type: IdType, raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9 /-]/g, "").replace(/\s+/g, " ").trim();
  const compact = cleaned.replace(/[\s/-]/g, "");
  const fail = (error: string) => ({ ok: false as const, error });
  switch (type) {
    case "AADHAAR":
      return /^[2-9]\d{11}$/.test(compact) ? { ok: true, value: `XXXX XXXX ${compact.slice(-4)}` } : fail("An Aadhaar number has 12 digits.");
    case "PASSPORT":
      return /^[A-Z0-9]{6,12}$/.test(compact) ? { ok: true, value: cleaned } : fail("Check the passport number.");
    case "DRIVING_LICENCE":
      return /^[A-Z0-9]{8,20}$/.test(compact) ? { ok: true, value: cleaned } : fail("Check the driving licence number.");
    case "VOTER_ID":
      return /^[A-Z0-9]{8,12}$/.test(compact) ? { ok: true, value: cleaned } : fail("Check the Voter ID number.");
    case "OTHER":
      return compact.length >= 4 && compact.length <= 40 ? { ok: true, value: cleaned } : fail("Enter a valid ID number.");
  }
}

export const maskId = (value: string) => {
  const compact = value.replace(/\s/g, "");
  return compact.length <= 4 ? "••••" : `•••• ${compact.slice(-4)}`;
};

export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" } as const;
export type PhotoExt = keyof typeof TYPES;
export const contentTypeFor = (key: string) => TYPES[key.split(".").pop() as PhotoExt] ?? "application/octet-stream";

/** What the file really is, by its first bytes. The name and type the browser sends are not trusted. */
export function sniff(bytes: Uint8Array): { ext: PhotoExt; type: string } | null {
  const head = (...expected: number[]) => expected.every((b, i) => bytes[i] === b);
  const at = (offset: number, text: string) => [...text].every((c, i) => bytes[offset + i] === c.charCodeAt(0));
  const ext: PhotoExt | null = head(0xff, 0xd8, 0xff) ? "jpg" : head(0x89, 0x50, 0x4e, 0x47) ? "png" : at(0, "RIFF") && at(8, "WEBP") ? "webp" : at(0, "%PDF") ? "pdf" : null;
  return ext ? { ext, type: TYPES[ext] } : null;
}
