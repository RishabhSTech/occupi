/** The month-end email to the host: the totals of the statement, and the way to the full one. */
import { detailGrid, EMAIL_COLORS, escapeHtml, renderEmail } from "@/lib/email/layout";
import type { RenderedEmail } from "@/lib/email/platform";
import { appUrl } from "@/lib/email/site-url";
import { monthName, rupees, type Statement } from "./build";

const C = EMAIL_COLORS;

export function statementEmail(statement: Statement & { business: string }, slug: string): RenderedEmail {
  const month = monthName(statement.month);
  const url = appUrl(`/s/${slug}/admin/finance/statement?month=${statement.month}`);
  const homes = statement.homes.filter((h) => h.moneyIn || h.moneyOut || h.nights);
  const cell = (text: string, right = false, bold = false) =>
    `<td style="padding:8px 0;border-top:1px solid ${C.border};font-size:13px;color:${C.ink};text-align:${right ? "right" : "left"};${bold ? "font-weight:600;" : ""}">${escapeHtml(text)}</td>`;
  const table = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
    <tr>${["Home", "In", "Out", "Left over"].map((h, i) => `<td style="padding:0 0 8px;font-size:10px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:${C.mutedFg};text-align:${i ? "right" : "left"};">${h}</td>`).join("")}</tr>
    ${homes.map((h) => `<tr>${cell(h.name)}${cell(rupees(h.moneyIn), true)}${cell(rupees(h.moneyOut), true)}${cell(rupees(h.net), true, true)}</tr>`).join("")}
  </table>`;
  const stays = `${statement.stays} ${statement.stays === 1 ? "stay" : "stays"}, ${statement.nights} ${statement.nights === 1 ? "night" : "nights"} booked`;

  return {
    subject: `${statement.business}: your statement for ${month}`,
    text: [
      `Your statement for ${month}`,
      "",
      `Money in: ${rupees(statement.moneyIn)}`,
      `Money out: ${rupees(statement.moneyOut)}`,
      `Left over: ${rupees(statement.net)}`,
      stays,
      "",
      ...homes.map((h) => `${h.name}: in ${rupees(h.moneyIn)}, out ${rupees(h.moneyOut)}, left over ${rupees(h.net)}`),
      "",
      `Every line, day by day: ${url}`,
      "You can stop this email on the same page.",
    ].join("\n"),
    html: renderEmail({
      brand: { name: "Occupi", logoUrl: appUrl("/email/occupi-logo.png"), color: C.blue },
      icon: "&#8377;",
      headline: `${month} statement`,
      subhead: `${statement.business}: ${stays}.`,
      body:
        detailGrid([
          { label: "Money in", value: rupees(statement.moneyIn) },
          { label: "Money out", value: rupees(statement.moneyOut) },
          { label: "Left over", value: rupees(statement.net) },
          { label: "Booked", value: `${statement.occupancy}% of nights` },
        ]) + table,
      button: { label: "See every line", url },
      footer: ["Occupi", "This is a summary from your own records, not a tax invoice or a bank record."],
      note: "Sent on the 1st of the month. You can stop it on the statement page.",
    }),
  };
}
