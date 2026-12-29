"use client";

import { useState } from "react";
import { AirVent, Bath, Car, Check, CookingPot, Flower2, ShowerHead, Tv, WashingMachine, Waves, Wifi, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

const PREVIEW = 10;

/* A picture for the common amenities; anything else gets a tick. */
const ICONS: [RegExp, LucideIcon][] = [
  [/wi-?fi|internet/i, Wifi], [/air.?con|\bac\b|fan/i, AirVent], [/kitchen|cook/i, CookingPot], [/park/i, Car], [/garden|lawn|terrace/i, Flower2],
  [/hot water|shower|geyser/i, ShowerHead], [/tv|television/i, Tv], [/wash|laundry/i, WashingMachine], [/pool|beach|sea/i, Waves], [/bath/i, Bath],
];
const iconFor = (name: string) => ICONS.find(([re]) => re.test(name))?.[1] ?? Check;

export function AmenityList({ amenities }: { amenities: string[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? amenities : amenities.slice(0, PREVIEW);
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {shown.map((name) => {
          const Icon = iconFor(name);
          return (
            <li key={name} className="flex flex-col items-center gap-2 rounded-2xl border border-border p-4 text-center text-sm text-foreground">
              <Icon className="size-7 text-primary" strokeWidth={1.6} aria-hidden />
              {name}
            </li>
          );
        })}
      </ul>
      {amenities.length > PREVIEW && (
        <Button variant="outline" className="mt-5" onClick={() => setAll((v) => !v)}>
          {all ? "Show fewer" : `Show all ${amenities.length} amenities`}
        </Button>
      )}
    </>
  );
}
