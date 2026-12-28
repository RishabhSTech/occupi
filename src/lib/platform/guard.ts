import "server-only";

/** Platform admins are the people in PLATFORM_ADMIN_EMAILS (comma separated). An empty list means nobody. */
export function isPlatformAdmin(email: string | null | undefined): boolean {
  const e = (email ?? "").trim().toLowerCase();
  if (!e) return false;
  return (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).includes(e);
}

export function assertPlatformAdmin(email: string | null | undefined): string {
  if (!isPlatformAdmin(email)) throw new Error("Only a platform admin can do this.");
  return email!.trim().toLowerCase();
}
