/** Where sign-up goes next, keeping who referred them and the plan they picked. */
export function startPath(referralCode?: string, plan?: string): string {
  const query = new URLSearchParams();
  if (referralCode) query.set("ref", referralCode);
  if (plan === "direct" || plan === "pro") query.set("plan", plan);
  const text = query.toString();
  return text ? `/start?${text}` : "/start";
}
