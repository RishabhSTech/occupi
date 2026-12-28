import "server-only";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { withTenant } from "@/lib/db/tenant";

export type ChecklistStepId = "business" | "property" | "photo" | "price" | "live" | "inbox" | "calendar";
export type Checklist = { steps: { id: ChecklistStepId; done: boolean }[]; doneCount: number; total: number };

/** Computed from the real rows every time, never stored, so it cannot drift. Sample data never counts. */
export async function getChecklist(actor: Actor): Promise<Checklist> {
  assertCan(actor, "property:read");
  const flags = await withTenant(actor, async (tx) => {
    const real = { isSample: false };
    const [property, photo, price, live, mailbox, feed] = await Promise.all([
      tx.property.count({ where: real }),
      tx.propertyPhoto.count({ where: { property: real } }),
      tx.property.count({ where: { ...real, basePrice: { gt: 0 } } }),
      tx.property.count({ where: { ...real, status: "ACTIVE" } }),
      tx.mailboxConnection.count({ where: { status: "CONNECTED" } }),
      tx.calendarFeed.count({ where: { unit: { property: real } } }),
    ]);
    return { business: true, property: property > 0, photo: photo > 0, price: price > 0, live: live > 0, inbox: mailbox > 0, calendar: feed > 0 };
  });
  const order: ChecklistStepId[] = ["business", "property", "photo", "price", "live", "inbox", "calendar"];
  const steps = order.map((id) => ({ id, done: flags[id] }));
  return { steps, doneCount: steps.filter((s) => s.done).length, total: steps.length };
}
