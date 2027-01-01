import "server-only";
import { cookies } from "next/headers";
import { DEMO_QUIET_COOKIE } from "./demo-cookie";

/** True when this browser asked to hide the "test data" wording, for screen recording. The data stays marked. */
export async function testLabelsHidden(): Promise<boolean> {
  return (await cookies()).get(DEMO_QUIET_COOKIE)?.value === "1";
}
