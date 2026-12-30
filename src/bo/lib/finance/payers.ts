/** People who can pay for an expense from their own pocket and be paid back: the team, by name. */
export type ExpensePayer = string;

export function isPayer(value: unknown): value is ExpensePayer {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 60;
}
