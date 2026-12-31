import { FlaskConical } from "lucide-react";
import { TestDataButton } from "./test-data-buttons";
import { TestLabelsButton } from "./test-labels-button";

/** Says plainly that some of what is on screen is made up. */
export function TestDataNote() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e3a008]/60 bg-[#fdf3d3]/80 px-4 py-2 text-[#5c3d00]">
      <p className="flex items-center gap-2 font-medium">
        <FlaskConical className="size-4 shrink-0" aria-hidden />
        Some homes and bookings here are made up. Guests cannot see or book them.
      </p>
      <span className="flex flex-wrap items-center gap-2">
        <TestLabelsButton hidden={false} />
        <TestDataButton loaded />
      </span>
    </div>
  );
}
