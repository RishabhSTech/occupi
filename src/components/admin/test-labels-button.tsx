"use client";

import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { DEMO_QUIET_COOKIE } from "@/lib/onboarding/demo-cookie";

/** Hides or shows the "test data" wording in this browser only. */
export function TestLabelsButton({ hidden }: { hidden: boolean }) {
  const router = useRouter();
  function toggle() {
    document.cookie = `${DEMO_QUIET_COOKIE}=${hidden ? "" : "1"}; path=/; max-age=${hidden ? 0 : 60 * 60 * 24 * 30}; samesite=lax`;
    router.refresh();
  }
  return (
    <button type="button" onClick={toggle} className="btn btn-secondary">
      {hidden ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
      {hidden ? "Show labels again" : "Hide labels for recording"}
    </button>
  );
}
