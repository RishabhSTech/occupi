import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { SAMPLE_COOKIE } from "@/components/platform/sample-cookie";
import { requireSession } from "@/lib/auth/guards";
import { platformAdminEmailFor } from "@/lib/platform/auth";
import { sampleSnapshot } from "@/lib/platform/sample";
import { getSnapshot } from "@/lib/platform/snapshot";

/**
 * The guard and the data for every panel screen. Each page calls it too, not only the layout, because
 * a layout does not run again when the browser moves between screens.
 */
export const loadPanel = cache(async () => {
  const session = await requireSession();
  const email = await platformAdminEmailFor(session.userId);
  if (!email) notFound();
  const sample = (await cookies()).get(SAMPLE_COOKIE)?.value === "1";
  const data = sample ? sampleSnapshot() : await getSnapshot(email);
  return { userId: session.userId, email, data };
});
