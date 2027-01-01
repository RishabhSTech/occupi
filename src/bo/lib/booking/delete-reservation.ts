import "server-only";
import { db } from "@/bo/lib/db";
import { deleteObjects } from "@/lib/storage/object-store";

/** Everything that hangs off one booking, removed with it in one transaction. History and imported emails stay, unlinked. */

export type DeleteCounts = { transactions: number; reviews: number; messages: number; cleaningTasks: number; nights: number };
export type DeletePreview = { id: string; code: string; status: string; propertyId: string; counts: DeleteCounts };

export async function getReservationDeletePreview(id: string): Promise<DeletePreview | null> {
  const r = await db.reservation.findUnique({
    where: { id },
    select: {
      id: true,
      code: true,
      status: true,
      propertyId: true,
      review: { select: { id: true } },
      _count: { select: { transactions: true, messages: true, cleaningTasks: true, nightsHeld: true } },
    },
  });
  if (!r) return null;
  return {
    id: r.id,
    code: r.code,
    status: r.status,
    propertyId: r.propertyId,
    counts: {
      transactions: r._count.transactions,
      reviews: r.review ? 1 : 0,
      messages: r._count.messages,
      cleaningTasks: r._count.cleaningTasks,
      nights: r._count.nightsHeld,
    },
  };
}

export function describeDeleteCounts(counts: DeleteCounts): string[] {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const lines: string[] = [];
  if (counts.transactions) lines.push(plural(counts.transactions, "finance entry", "finance entries"));
  if (counts.reviews) lines.push("its guest review");
  if (counts.messages) lines.push(plural(counts.messages, "guest message", "guest messages"));
  if (counts.cleaningTasks) lines.push(plural(counts.cleaningTasks, "cleaning task", "cleaning tasks"));
  return lines;
}

export async function deleteReservationCompletely(id: string, actor: { id: string; name: string }) {
  const preview = await getReservationDeletePreview(id);
  if (!preview) return null;
  const photos = await db.reservationGuest.findMany({ where: { reservationId: id }, select: { idPhotoKey: true } });
  await db.$transaction(async (tx) => {
    await tx.processedEmail.updateMany({ where: { reservationId: id }, data: { reservationId: null } });
    await tx.transaction.deleteMany({ where: { reservationId: id } });
    await tx.review.deleteMany({ where: { reservationId: id } });
    await tx.cleaningTask.deleteMany({ where: { reservationId: id } });
    await tx.inventoryNight.deleteMany({ where: { reservationId: id } });
    await tx.message.deleteMany({ where: { reservationId: id } });
    await tx.reservationGuest.deleteMany({ where: { reservationId: id } });
    await tx.reservation.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        userId: actor.id,
        userName: actor.name,
        action: "RESERVATION_DELETED",
        entityType: "Reservation",
        entityId: id,
        summary: `${preview.code} deleted by ${actor.name}`,
      },
    });
  });
  await deleteObjects(photos.map((p) => p.idPhotoKey));
  return { counts: preview.counts, propertyId: preview.propertyId, hadReview: preview.counts.reviews > 0 };
}
