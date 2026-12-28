/** Until Plan 5 attaches real plans, every organization gets this many AI-parsed emails a month. */
export const FREE_PLAN_AI_EMAILS_PER_MONTH = 100;

/** "YYYY-MM" in UTC, the billing month key of ai_usage. */
export function periodOf(now: Date): string {
  return now.toISOString().slice(0, 7);
}
