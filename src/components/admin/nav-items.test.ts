import { describe, expect, it } from "vitest";
import { navItemsFor } from "./nav-items";

describe("navItemsFor", () => {
  it("gives owners every item in order and managers all but Team", () => {
    const labels = ["Today", "Calendar", "Reservations", "Properties", "Booking site", "Inbox and calendars", "Share", "Team", "Billing"];
    expect(navItemsFor("OWNER").map((i) => i.label)).toEqual(labels);
    expect(navItemsFor("MANAGER").map((i) => i.label)).toEqual(labels.filter((l) => l !== "Team"));
  });
  it("keeps staff away from properties, site, share and billing", () => {
    expect(navItemsFor("STAFF").map((i) => i.label)).toEqual(["Today", "Calendar", "Reservations", "Inbox and calendars"]);
  });
  it("gives the owner portal read-only screens", () => {
    expect(navItemsFor("OWNER_PORTAL").map((i) => i.label)).toEqual(["Today", "Calendar", "Reservations"]);
  });
  it("marks at most three items for the phone tab bar", () => {
    for (const role of ["OWNER", "MANAGER", "STAFF", "OWNER_PORTAL"] as const) {
      expect(navItemsFor(role).filter((i) => i.mobile).length).toBeLessThanOrEqual(3);
    }
  });
});
