import Link from "next/link";
import { PRO_PRICE_PAISE, rupees } from "@/lib/billing/plans";

/** Shown where a Direct host meets a Pro feature. */
export function ProOnly({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-4">
      <p className="text-sm font-semibold text-foreground">
        <span className="mr-2 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-white">Pro</span>
        {title}
      </p>
      <p className="mt-2 text-sm text-muted-foreground">{children}</p>
      <Link href="/admin/billing" className="mt-3 inline-block text-sm font-semibold text-primary underline">
        See Pro, {rupees(PRO_PRICE_PAISE)} + GST a home
      </Link>
    </div>
  );
}
