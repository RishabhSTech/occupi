"use client";

import { FlaskConical } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/bo/components/ui/button";
import { SAMPLE_COOKIE } from "./sample-cookie";

/** Switches between your real numbers and made-up ones. Only a cookie changes; nothing is written. */
export function SampleToggle({ on, className }: { on: boolean; className?: string }) {
  const router = useRouter();
  const flip = () => {
    document.cookie = `${SAMPLE_COOKIE}=${on ? "" : "1"}; path=/; samesite=lax; max-age=${on ? 0 : 86_400}`;
    router.refresh();
  };
  return (
    <Button variant={on ? "default" : "outline"} onClick={flip} aria-pressed={on} className={className}>
      <FlaskConical aria-hidden />
      {on ? "Back to real data" : "Sample data"}
    </Button>
  );
}
