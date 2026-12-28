import "server-only";
import { adminDb } from "@/lib/db/client";

const TOTAL = 100;

/** Founding 100 seats left. A count only; nothing about the organizations is exposed. */
export async function foundingSeatsLeft(): Promise<{ total: 100; taken: number; left: number }> {
  const taken = await adminDb.subscription.count({ where: { founding: true } });
  return { total: TOTAL, taken, left: Math.max(0, TOTAL - taken) };
}
