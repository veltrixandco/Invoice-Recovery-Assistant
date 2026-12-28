import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext, hashPassword } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { createOrgNotification } from "@/lib/notifications";
import { getPlanDefinition } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const addMemberSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(100),
  role: z
    .enum(["ADMIN", "FINANCE_MANAGER", "MEMBER", "READ_ONLY"])
    .default("MEMBER"),
});

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const members = await prisma.membership.findMany({
    where: { organizationId: ctx.organization.id },
    include: {
      user: { select: { id: true, name: true, email: true, createdAt: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    members: members.map((m) => ({
      id: m.id,
      role: m.role,
      createdAt: m.createdAt,
      user: m.user,
    })),
  });
}

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "org:manage_team")) {
      return jsonError("Permission denied: cannot manage team members", 403);
    }

    const plan = getPlanDefinition(ctx.organization.planTier);
    const currentCount = await prisma.membership.count({
      where: { organizationId: ctx.organization.id },
    });

    if (currentCount >= plan.limits.maxTeamMembers) {
      return jsonError(
        `Your ${plan.name} plan allows up to ${plan.limits.maxTeamMembers} team member(s). Upgrade to add more.`,
        403
      );
    }

    const body = await request.json();
    const data = addMemberSchema.parse(body);

    let user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user) {
      const passwordHash = await hashPassword(data.password);
      user = await prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash,
        },
      });
    }

    const existingMembership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: ctx.organization.id,
        },
      },
    });
    if (existingMembership) {
      return jsonError("User is already a member of this organization", 409);
    }

    const membership = await prisma.membership.create({
      data: {
        userId: user.id,
        organizationId: ctx.organization.id,
        role: data.role,
      },
      include: {
        user: { select: { id: true, name: true, email: true, createdAt: true } },
      },
    });

    await createOrgNotification({
      organizationId: ctx.organization.id,
      category: "TEAM_INVITATION",
      title: `Team member added (${data.role})`,
      message: `${data.name} (${data.email}) joined ${ctx.organization.name}.`,
      link: `/settings`,
    });

    return NextResponse.json({ member: membership }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
