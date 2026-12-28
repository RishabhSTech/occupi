"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";

const PREVIEW = 10;

export function AmenityList({ amenities }: { amenities: string[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? amenities : amenities.slice(0, PREVIEW);
  return (
    <>
      <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {shown.map((name) => (
          <li key={name} className="flex items-center gap-3 text-sm text-foreground">
            <Check className="size-4 text-muted-foreground" />
            {name}
          </li>
        ))}
      </ul>
      {amenities.length > PREVIEW && (
        <Button variant="outline" className="mt-5" onClick={() => setAll((v) => !v)}>
          {all ? "Show fewer" : `Show all ${amenities.length} amenities`}
        </Button>
      )}
    </>
  );
}
