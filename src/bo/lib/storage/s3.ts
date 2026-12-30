/** Occupi has no file storage yet, so receipts are links the user pastes. */
export function isOwnStorageUrl(url: string): boolean {
  return /^https:\/\//i.test(url);
}
