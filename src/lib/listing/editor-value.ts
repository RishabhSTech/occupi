import type { Property } from "@prisma/client";
import { canonicalAmenity } from "./amenities";
import { highlightRows, readRows, thingRows } from "./data";

/** What the listing editor starts from, read off a saved home. */
export function listingEditorValue(p: Property) {
  return {
    isGuestFavourite: p.isGuestFavourite,
    checkInFrom: p.checkInFrom ?? "",
    checkInTo: p.checkInTo ?? "",
    checkOutBy: p.checkOutBy ?? "",
    amenities: p.amenities.map(canonicalAmenity),
    unavailableAmenities: p.unavailableAmenities.map(canonicalAmenity),
    highlights: readRows(highlightRows, p.highlights),
    thingsToKnow: readRows(thingRows, p.thingsToKnow),
    houseRules: p.houseRules,
    cancellationPolicy: p.cancellationPolicy,
  };
}
