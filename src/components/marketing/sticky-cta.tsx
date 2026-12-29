import Link from "next/link";
import { PRIMARY_CTA } from "./cta";

export function StickyCta() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card p-3 lg:hidden">
      <Link href="/signin?new=1" className={`${PRIMARY_CTA} w-full`}>Get started</Link>
    </div>
  );
}
