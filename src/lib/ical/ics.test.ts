import { describe, expect, it } from "vitest";
import { buildIcs, parseIcs } from "./ics";

const wrap = (body: string) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${body}END:VCALENDAR\r\n`;
const ev = (lines: string) => `BEGIN:VEVENT\r\n${lines}\r\nEND:VEVENT\r\n`;

describe("parseIcs", () => {
  it("reads all-day events with exclusive end dates", () => {
    const out = parseIcs(wrap(ev("UID:a\r\nDTSTART;VALUE=DATE:20270310\r\nDTEND;VALUE=DATE:20270313")));
    expect(out).toEqual([{ uid: "a", start: "2027-03-10", end: "2027-03-13" }]);
  });

  it("uses the date of date-times, so a stay ending at 11:00 ends that day", () => {
    const out = parseIcs(wrap(ev("UID:b\r\nDTSTART:20270310T150000Z\r\nDTEND:20270312T110000Z")));
    expect(out[0]).toMatchObject({ start: "2027-03-10", end: "2027-03-12" });
  });

  it("uses the local date as written for TZID date-times", () => {
    const out = parseIcs(wrap(ev("UID:c\r\nDTSTART;TZID=Asia/Kolkata:20270310T140000\r\nDTEND;TZID=Asia/Kolkata:20270311T100000")));
    expect(out[0]).toMatchObject({ start: "2027-03-10", end: "2027-03-11" });
  });

  it("gives a single-day all-day event without DTEND one night", () => {
    const out = parseIcs(wrap(ev("UID:d\r\nDTSTART;VALUE=DATE:20270228")));
    expect(out[0]).toMatchObject({ start: "2027-02-28", end: "2027-03-01" });
  });

  it("unfolds continuation lines and accepts LF endings", () => {
    const text = "BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:long\n id-part2\nDTSTART;VALUE=DATE:20270310\nDTEND;VALUE=DATE:20270311\nEND:VEVENT\nEND:VCALENDAR\n";
    expect(parseIcs(text)[0].uid).toBe("longid-part2");
  });

  it("skips cancelled events, inverted ranges and non-events", () => {
    const text = wrap(
      "BEGIN:VTIMEZONE\r\nTZID:X\r\nEND:VTIMEZONE\r\n" +
        ev("UID:x\r\nSTATUS:CANCELLED\r\nDTSTART;VALUE=DATE:20270310\r\nDTEND;VALUE=DATE:20270312") +
        ev("UID:y\r\nDTSTART;VALUE=DATE:20270312\r\nDTEND;VALUE=DATE:20270310") +
        ev("UID:z\r\nDTSTART;VALUE=DATE:20270320\r\nDTEND;VALUE=DATE:20270322"),
    );
    expect(parseIcs(text).map((e) => e.uid)).toEqual(["z"]);
  });

  it("rejects HTML and empty input", () => {
    expect(() => parseIcs("<html>Error 500</html>")).toThrow("Not an iCalendar feed");
    expect(() => parseIcs("")).toThrow("Not an iCalendar feed");
  });

  it("keeps at most 5000 events", () => {
    const many = Array.from({ length: 5100 }, (_, i) => ev(`UID:e${i}\r\nDTSTART;VALUE=DATE:20270310\r\nDTEND;VALUE=DATE:20270311`)).join("");
    expect(parseIcs(wrap(many))).toHaveLength(5000);
  });
});

describe("buildIcs", () => {
  const now = new Date("2026-12-28T10:00:00Z");
  it("round-trips through parseIcs with CRLF and a neutral summary", () => {
    const events = [{ uid: "u1", start: "2027-03-10", end: "2027-03-13" }];
    const text = buildIcs(events, { prodId: "-//Occupi//EN", now });
    expect(text).toContain("\r\n");
    expect(text).not.toMatch(/[^\r]\n/);
    expect(text).toContain("SUMMARY:Not available");
    expect(parseIcs(text)).toEqual(events);
  });

  it("folds lines longer than 75 octets", () => {
    const text = buildIcs([{ uid: "x".repeat(120), start: "2027-03-10", end: "2027-03-11" }], { prodId: "-//Occupi//EN", now });
    for (const line of text.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(parseIcs(text)[0].uid).toBe("x".repeat(120));
  });
});
