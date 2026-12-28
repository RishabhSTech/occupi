import type { Prisma } from "@prisma/client";

/**
 * OTA emails name a listing by its own title, not our property id, so matching is best-effort and
 * deliberately conservative: it returns a match only when one property clearly stands out, otherwise
 * null, which sends the email to "needs review" instead of guessing.
 */

const MIN_SCORE = 0.4;
const MIN_MARGIN_OVER_RUNNER_UP = 0.15;

function normalize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

type Candidate = { propertyId: string; propertyName: string; locationArea: string };

/**
 * Words weigh by how few properties use them: a distinctive word names one home, while a word on many
 * says little. A word in the title that no property uses is probably marketing copy and counts little.
 */
export function rankProperties(hint: string, properties: Candidate[]) {
  const hintTokens = [...new Set(normalize(hint))];
  const docs = properties.map((p) => ({
    ...p,
    nameTokens: new Set(normalize(p.propertyName)),
    allTokens: new Set(normalize(`${p.propertyName} ${p.locationArea}`)),
  }));

  const docFreq = new Map<string, number>();
  for (const d of docs) for (const t of d.allTokens) docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
  const n = docs.length;
  const idf = (t: string) => Math.log(1 + n / (docFreq.get(t) ?? 1));
  const unknownWeight = Math.log(1 + n) / 2;
  const hintWeight = (t: string) => (docFreq.has(t) ? idf(t) : unknownWeight);
  const totalHintWeight = hintTokens.reduce((sum, t) => sum + hintWeight(t), 0);

  return docs
    .map((d) => {
      const scoreAgainst = (tokens: Set<string>) => {
        if (hintTokens.length === 0 || tokens.size === 0) return { covered: 0, hintCovered: 0, shared: 0 };
        const shared = hintTokens.filter((t) => tokens.has(t));
        const sharedWeight = shared.reduce((sum, t) => sum + idf(t), 0);
        const tokenWeight = [...tokens].reduce((sum, t) => sum + idf(t), 0);
        return {
          covered: sharedWeight / tokenWeight,
          hintCovered: totalHintWeight > 0 ? sharedWeight / totalHintWeight : 0,
          shared: shared.length,
        };
      };
      const byName = scoreAgainst(d.nameTokens);
      const byNameAndArea = scoreAgainst(d.allTokens);
      const shortTitle = byName.shared >= 2 ? byName.hintCovered * 0.9 : 0;
      return {
        propertyId: d.propertyId,
        propertyName: d.propertyName,
        score: Math.max(byName.covered, byNameAndArea.covered * 0.9, shortTitle),
      };
    })
    .sort((a, b) => b.score - a.score);
}

/** Matches within the transaction's organization only (row-level security), skipping archived homes. */
export async function matchPropertyByHint(
  tx: Prisma.TransactionClient,
  hint: string,
): Promise<{ propertyId: string; propertyName: string; confidence: number } | null> {
  const trimmed = hint.trim();
  if (!trimmed) return null;
  // A booking email proves the listing is live on that site even if the home is still a draft here.
  const properties = await tx.property.findMany({ where: { status: { not: "ARCHIVED" }, isSample: false }, select: { id: true, name: true, city: true } });
  if (properties.length === 0) return null;
  const candidates = properties.map((p) => ({ propertyId: p.id, propertyName: p.name, locationArea: p.city }));
  const [best, runnerUp] = rankProperties(trimmed, candidates);
  if (!best || best.score < MIN_SCORE) return null;
  if (runnerUp && best.score - runnerUp.score < MIN_MARGIN_OVER_RUNNER_UP) return null;
  return { propertyId: best.propertyId, propertyName: best.propertyName, confidence: best.score };
}
