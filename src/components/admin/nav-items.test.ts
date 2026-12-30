import { describe, expect, it } from "vitest";
import { navItemsFor } from "./nav-items";

describe("navItemsFor", () => {
  it("gives owners and managers every item in order", () => {
    const labels = ["Home", "Calendar", "Bookings", "Guests", "Homes", "Prices", "Booking site", "Connect Airbnb & more", "Earnings", "Share", "Billing"];
    expect(navItemsFor("OWNER").map((i) => i.label)).toEqual(labels);
    expect(navItemsFor("MANAGER").map((i) => i.label)).toEqual(labels);
  });
  it("keeps staff away from properties, site, share and billing", () => {
    expect(navItemsFor("STAFF").map((i) => i.label)).toEqual(["Home", "Calendar", "Bookings", "Guests", "Connect Airbnb & more"]);
  });
  it("gives the owner portal read-only screens", () => {
    expect(navItemsFor("OWNER_PORTAL").map((i) => i.label)).toEqual(["Home", "Calendar", "Bookings"]);
  });
  it("marks at most three items for the phone tab bar", () => {
    for (const role of ["OWNER", "MANAGER", "STAFF", "OWNER_PORTAL"] as const) {
      expect(navItemsFor(role).filter((i) => i.mobile).length).toBeLessThanOrEqual(3);
    }
  });
});
