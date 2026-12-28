import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb, db } from "@/lib/db/client";
import { withTenant } from "@/lib/db/tenant";
import { cleanupFixtures, makeOrg, type TestOrg } from "@/lib/testing/fixtures";
import { matchPropertyByHint, rankProperties } from "./match-property";

describe("rankProperties", () => {
  const area = "Goa";
  const homes = [
    { propertyId: "sapphire", propertyName: "Sapphire by LKS | Elegant 2BHK Retreat with Pool", locationArea: area },
    { propertyId: "gather", propertyName: "The Gather Villa by LKS", locationArea: area },
    { propertyId: "milano", propertyName: "Milano by LKS | Elegant 3BHK Retreat", locationArea: area },
    { propertyId: "garden", propertyName: "Assagao Garden Villa", locationArea: area },
  ];
  it("matches a short listing title on its distinctive word", () => {
    const [best, next] = rankProperties("Sapphire 2BHK", homes);
    expect(best.propertyId).toBe("sapphire");
    expect(best.score - next.score).toBeGreaterThanOrEqual(0.15);
  });
  it("matches a long title with extra words", () => {
    expect(rankProperties("Milano by LKS | Elegant 3BHK Retreat with Balcony", homes)[0].propertyId).toBe("milano");
  });
});

describe("matchPropertyByHint", () => {
  let a: TestOrg;
  let b: TestOrg;
  const base = { description: "", city: "Goa", state: "Goa", addressLine: "", capacity: 2 };
  const make = (organizationId: string, name: string, slug: string, status: "ACTIVE" | "DRAFT" | "ARCHIVED" = "ACTIVE") =>
    adminDb.property.create({ data: { organizationId, name, slug, city: "Goa", state: "Goa", status } });

  beforeAll(async () => {
    a = await makeOrg(["OWNER"]);
    b = await makeOrg(["OWNER"]);
    void base;
    await make(a.organizationId, "The Gather Villa", "gather");
    await make(a.organizationId, "Lake House One", "lake1");
    await make(a.organizationId, "Lake House Two", "lake2");
    await make(a.organizationId, "Milano Retreat Draft", "milano", "DRAFT");
    await make(a.organizationId, "Old Cottage Hideaway", "old", "ARCHIVED");
    await make(b.organizationId, "Zanzibar Palace Suite", "zanzibar");
  });
  afterAll(async () => {
    await cleanupFixtures();
    await Promise.all([db.$disconnect(), adminDb.$disconnect()]);
  });
  const match = (org: TestOrg, hint: string) => withTenant({ organizationId: org.organizationId }, (tx) => matchPropertyByHint(tx, hint));

  it("returns a clear match, including a draft property", async () => {
    expect((await match(a, "The Gather Villa - Entire villa"))?.propertyName).toBe("The Gather Villa");
    expect((await match(a, "Milano Retreat Draft with Balcony"))?.propertyName).toBe("Milano Retreat Draft");
  });
  it("returns null for ties, unrelated hints, empty hints and archived homes", async () => {
    expect(await match(a, "Lake House")).toBeNull();
    expect(await match(a, "Completely Unrelated Listing 12345")).toBeNull();
    expect(await match(a, "   ")).toBeNull();
    expect(await match(a, "Old Cottage Hideaway")).toBeNull();
  });
  it("never returns another organization's property", async () => {
    expect(await match(a, "Zanzibar Palace Suite")).toBeNull();
    expect((await match(b, "Zanzibar Palace Suite"))?.propertyName).toBe("Zanzibar Palace Suite");
  });
});
