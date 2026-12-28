import { execSync } from "node:child_process";
import { ensureRoles } from "./scripts/ensure-roles";

/** Brings the test database to the current schema once per test run. */
export default async function setup(): Promise<void> {
  await ensureRoles();
  execSync("npx prisma migrate deploy", { stdio: "inherit", env: process.env });
}
