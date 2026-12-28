/** "YYYY-MM" in UTC, the billing month key of ai_usage. */
export function periodOf(now: Date): string {
  return now.toISOString().slice(0, 7);
}
