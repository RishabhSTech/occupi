import { addDays, parseISODate, toISODate } from "@/lib/dates";

export type IcsEvent = { uid: string; start: string; end: string };

const MAX_EVENTS = 5000;

function unfold(text: string): string[] {
  const raw = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const lines: string[] = [];
  for (const line of raw) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && lines.length > 0) lines[lines.length - 1] += line.slice(1);
    else lines.push(line);
  }
  return lines;
}

/** "20270310" or "20270310T150000Z" -> "2027-03-10"; anything else -> null. */
function toIsoDay(value: string): string | null {
  const m = value.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T\d{6}Z?)?$/);
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}`;
  const d = parseISODate(iso);
  return Number.isNaN(d.getTime()) || toISODate(d) !== iso ? null : iso;
}

export function parseIcs(text: string): IcsEvent[] {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error("Not an iCalendar feed");
  const events: IcsEvent[] = [];
  let current: Record<string, string> | null = null;
  for (const line of unfold(text)) {
    const upper = line.toUpperCase();
    if (upper === "BEGIN:VEVENT") {
      current = {};
      continue;
    }
    if (upper === "END:VEVENT") {
      const ev = current;
      current = null;
      if (!ev || ev.STATUS?.toUpperCase() === "CANCELLED") continue;
      const start = ev.DTSTART ? toIsoDay(ev.DTSTART) : null;
      if (!start) continue;
      const end = ev.DTEND ? toIsoDay(ev.DTEND) : toISODate(addDays(parseISODate(start), 1));
      if (!end || end <= start) continue;
      events.push({ uid: ev.UID ?? `${start}-${end}`, start, end });
      if (events.length >= MAX_EVENTS) break;
      continue;
    }
    if (!current) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const name = line.slice(0, colon).split(";")[0].toUpperCase();
    if (name === "UID" || name === "DTSTART" || name === "DTEND" || name === "STATUS") current[name] = line.slice(colon + 1);
  }
  return events;
}

function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  let limit = 75;
  while (Buffer.byteLength(rest) > limit) {
    let cut = limit;
    while (Buffer.byteLength(rest.slice(0, cut)) > limit) cut--;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
    limit = 74; // continuation lines start with a space
  }
  out.push(rest);
  return out.join("\r\n ");
}

const compact = (iso: string) => iso.replaceAll("-", "");

export function buildIcs(events: IcsEvent[], opts: { prodId: string; now: Date }): string {
  const stamp = opts.now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:${opts.prodId}`, "CALSCALE:GREGORIAN"];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(e.start)}`,
      `DTEND;VALUE=DATE:${compact(e.end)}`,
      "SUMMARY:Not available",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
