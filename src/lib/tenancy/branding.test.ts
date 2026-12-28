import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/auth/permissions";
import { adminDb, db } from "@/lib/db/client";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { getBranding, updateBranding } from "./branding";

let a: TestOrg;
let b: TestOrg;
const good = { name: "Sunrise Stays", tagline: "Homes near the lake", brandColor: "#aa3300", contactPhone: "+91 98765-43210", contactEmail: "hi@sunrise.test", whatsapp: "919876543210" };

beforeAll(async () => {
  a = await makeOrg();
  b = await makeOrg(["OWNER"]);
});
afterAll(async () => {
  await cleanupFixtures();
  await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
});

describe("branding", () => {
  it("saves as owner or manager and reads back, without touching another organization", async () => {
    const before = await getBranding(b.actor("OWNER"));
    await updateBranding(a.actor("OWNER"), good);
    expect(await getBranding(a.actor("STAFF"))).toEqual(good);
    expect(await getBranding(b.actor("OWNER"))).toEqual(before);
    await updateBranding(a.actor("MANAGER"), { ...good, tagline: "" });
    expect((await getBranding(a.actor("OWNER"))).tagline).toBe("");
  });
  it("is closed to staff", async () => {
    await expect(updateBranding(a.actor("STAFF"), good)).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("rejects bad values with a plain message", async () => {
    const bad = [
      { brandColor: "red" }, { brandColor: "#12345" }, { name: "   " }, { name: "x".repeat(81) }, { tagline: "x".repeat(121) },
      { whatsapp: "call me" }, { contactPhone: "1".repeat(21) }, { contactEmail: "nope" },
    ];
    for (const patch of bad) {
      await expect(updateBranding(a.actor("OWNER"), { ...good, ...patch })).rejects.toMatchObject({ constructor: Error });
    }
    expect((await getBranding(a.actor("OWNER"))).name).toBe(good.name);
  });
  it("trims the name and normalises the colour to lower case", async () => {
    await updateBranding(a.actor("OWNER"), { ...good, name: "  Padded  ", brandColor: "#AABBCC" });
    expect(await getBranding(a.actor("OWNER"))).toMatchObject({ name: "Padded", brandColor: "#aabbcc" });
  });
});
