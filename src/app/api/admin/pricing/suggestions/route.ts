import { NextResponse } from "next/server";
import { z } from "zod";
import { guardApi, inScope, outOfScope } from "@/bo/lib/auth/guards";
import { INVENTORY_ROLES } from "@/bo/lib/auth/roles";
import { db } from "@/bo/lib/db";
import { limitsOf } from "@/lib/billing/tier";
import { chooseSuggestions, StaleSuggestionError } from "@/lib/pricing/suggestions";
import { todayIn } from "@/lib/statement/build";

const schema = z.object({
  propertyId: z.string().min(1),
  action: z.enum(["use", "skip"]),
  nights: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), price: z.number().positive() })).min(1).max(90),
});

/** Uses or skips suggested prices. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pick at least one night." }, { status: 400 });
  const auth = await guardApi(INVENTORY_ROLES);
  if ("error" in auth) return auth.error;
  if (!(await limitsOf(auth.user.organizationId)).priceSuggestions) return NextResponse.json({ error: "Suggested prices are part of the Pro plan. See Billing." }, { status: 402 });
  if (!inScope(auth.scope, parsed.data.propertyId)) return outOfScope();
  try {
    const count = await db.$transaction(
      (tx) => chooseSuggestions(tx, { ...parsed.data, organizationId: auth.user.organizationId, today: todayIn("Asia/Kolkata") }),
      { timeout: 20_000 },
    );
    return NextResponse.json({ count });
  } catch (error) {
    if (error instanceof StaleSuggestionError) return NextResponse.json({ error: error.message }, { status: 409 });
    throw error;
  }
}
