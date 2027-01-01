import "server-only";
import { assertCan, type Actor } from "@/lib/auth/permissions";
import { getEntitlementsTx } from "@/lib/billing/entitlements";
import { withTenant } from "@/lib/db/tenant";

export type ChecklistStepId = "business" | "property" | "photo" | "price" | "live" | "inbox" | "calendar";
export type Checklist = { steps: { id: ChecklistStepId; done: boolean; label: string; href: string }[]; doneCount: number; total: number };

const STEPS: Record<ChecklistStepId, { label: string; href: string }> = {
  business: { label: "Name your business", href: "/admin/site" },
  property: { label: "Add your first home", href: "/admin/properties" },
  photo: { label: "Add a photo", href: "/admin/properties" },
  price: { label: "Set a nightly price", href: "/admin/properties" },
  live: { label: "Make a home live", href: "/admin/properties" },
  inbox: { label: "Connect your booking inbox", href: "/admin/integrations" },
  calendar: { label: "Add a calendar feed", href: "/admin/integrations" },
};

/** Computed from the real rows every time, never stored, so it cannot drift. Sample data never counts. */
export async function getChecklist(actor: Actor): Promise<Checklist> {
  assertCan(actor, "property:read");
  const { flags, inboxInPlan } = await withTenant(actor, async (tx) => {
    const real = { isSample: false };
    const [property, photo, price, live, mailbox, feed] = await Promise.all([
      tx.property.count({ where: real }),
      tx.propertyPhoto.count({ where: { property: real } }),
      tx.property.count({ where: { ...real, basePrice: { gt: 0 } } }),
      tx.property.count({ where: { ...real, status: "ACTIVE" } }),
      tx.mailboxConnection.count({ where: { status: "CONNECTED" } }),
      tx.calendarFeed.count({ where: { unit: { property: real } } }),
    ]);
    const { limits } = await getEntitlementsTx(tx, actor.organizationId);
    return {
      flags: { business: true, property: property > 0, photo: photo > 0, price: price > 0, live: live > 0, inbox: mailbox > 0, calendar: feed > 0 },
      inboxInPlan: limits.bookingInbox,
    };
  });
  const all: ChecklistStepId[] = ["business", "property", "photo", "price", "live", "inbox", "calendar"];
  const order = all.filter((id) => id !== "inbox" || inboxInPlan);
  const steps = order.map((id) => ({ id, done: flags[id], ...STEPS[id] }));
  return { steps, doneCount: steps.filter((s) => s.done).length, total: steps.length };
}
