import type { Guest, Prisma } from "@prisma/client";

export { GuestConflictError } from "@/lib/booking/reservations";

/** The guest these details belong to: by email first, then by phone number. */
export async function findGuest(
  client: Prisma.TransactionClient,
  details: { name?: string | null; email?: string | null; phone?: string | null },
): Promise<Guest | null> {
  const email = details.email?.trim().toLowerCase();
  const phone = details.phone?.trim();
  if (email) {
    const byEmail = await client.guest.findFirst({ where: { email }, orderBy: { createdAt: "asc" } });
    if (byEmail) return byEmail;
  }
  return phone ? client.guest.findFirst({ where: { phone }, orderBy: { createdAt: "asc" } }) : null;
}
