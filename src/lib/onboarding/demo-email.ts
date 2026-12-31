/** Made-up guests use example.com addresses. While recording, those are left off the screen. */
export function shownEmail<T extends string | null>(email: T, quiet: boolean): T | null {
  return quiet && email?.endsWith("@example.com") ? null : email;
}
