import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { getPlanDefinition } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) {
    return jsonError("Unauthorized", 401);
  }

  const memberships = await prisma.membership.findMany({
    where: { userId: ctx.user.id },
    include: {
      organization: {
        select: { id: true, name: true, slug: true, planTier: true, baseCurrency: true },
      },
    },
  });

  const plan = getPlanDefinition(ctx.organization.planTier);
  // The token is never part of the client session payload.
  const safeOrganization = { ...ctx.organization, whatsappAccessToken: undefined };

  return NextResponse.json({
    user: ctx.user,
    organization: safeOrganization,
    role: ctx.role,
    plan,
    memberships: memberships.map((m) => ({
      organizationId: m.organizationId,
      role: m.role,
      organization: m.organization,
    })),
  });
}
