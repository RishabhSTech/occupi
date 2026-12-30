import "server-only";
import { cache } from "react";
import { withTenant } from "@/lib/db/tenant";

/** The name and address of the business being worked on; read once per request. */
export const currentOrganization = cache((userId: string, organizationId: string) =>
  withTenant({ userId, organizationId }, (tx) => tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { name: true, slug: true } })),
);
