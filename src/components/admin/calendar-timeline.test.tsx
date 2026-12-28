import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CalendarTimeline } from "./calendar-timeline";

const rows = [{ propertyId: "p1", propertyName: "Home One", unitId: "u1", unitName: "Entire home", cells: [
  { date: "2031-05-01", state: "FREE" as const, price: 7000 },
  { date: "2031-05-02", state: "BOOKED" as const, source: "AIRBNB" as const, reservationId: "r1", label: "Asha" },
  { date: "2031-05-03", state: "BLOCKED" as const, source: "ICAL" as const, label: "AIRBNB" },
] }];

describe("CalendarTimeline", () => {
  it("links booked cells to the reservation and free cells to a prefilled booking", () => {
    const html = renderToStaticMarkup(<CalendarTimeline days={rows[0].cells.map((c) => c.date)} rows={rows} canBook />);
    expect(html).toContain('href="/admin/reservations/r1"');
    expect(html).toContain("/admin/reservations/new?propertyId=p1&amp;checkIn=2031-05-01&amp;checkOut=2031-05-02");
    expect(html).toContain("Home One");
  });
  it("does not offer booking links to read-only roles, and has an accessible table", () => {
    const html = renderToStaticMarkup(<CalendarTimeline days={rows[0].cells.map((c) => c.date)} rows={rows} canBook={false} />);
    expect(html).not.toContain("reservations/new");
    expect(html).toContain("<caption");
    expect(html).toContain('scope="row"');
  });
});
