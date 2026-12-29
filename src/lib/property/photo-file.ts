/* Rules for an uploaded photo file, shared by the server and the picker in the browser. */

/** The browser shrinks photos far below this; it is also under common serverless body limits. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

export type PhotoType = "image/jpeg" | "image/png" | "image/webp";

/** The type read from the file's first bytes; the name and declared type are never trusted. */
export function sniffImageType(b: Uint8Array): PhotoType | null {
  const has = (at: number, sig: number[]) => sig.every((v, i) => b[at + i] === v);
  if (has(0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (has(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (has(0, [0x52, 0x49, 0x46, 0x46]) && has(8, [0x57, 0x45, 0x42, 0x50])) return "image/webp";
  return null;
}
