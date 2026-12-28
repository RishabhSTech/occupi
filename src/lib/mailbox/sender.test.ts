import { describe, expect, it } from "vitest";
import { buildImapSearchQuery, sourceFromAddress } from "./sender";

describe("sourceFromAddress", () => {
  it.each([
    ["automated@mail.airbnb.com", "AIRBNB"],
    ["automated@airbnb.com", "AIRBNB"],
    ["noreply@booking.com", "BOOKING_COM"],
    ["guest@message.booking.com", "BOOKING_COM"],
    ["x@agoda.com", "AGODA"],
    ["Airbnb <automated@airbnb.com>", "AIRBNB"],
  ])("maps %s", (address, source) => expect(sourceFromAddress(address)).toBe(source));

  it.each(["x@airbnb.com.evil.test", "x@notairbnb.com", "someone@example.com", "no at sign"])("never guesses for %s", (address) =>
    expect(sourceFromAddress(address)).toBeNull(),
  );
});

describe("buildImapSearchQuery", () => {
  it("searches since the date for every known OTA domain", () => {
    const since = new Date("2027-01-01");
    const q = buildImapSearchQuery(since);
    expect(q.since).toBe(since);
    expect(q.or?.map((c) => c.from)).toEqual(expect.arrayContaining(["airbnb.com", "booking.com", "agoda.com"]));
  });
});
