import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { hasPermission, invoiceAccessWhere } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function GET(request: Request) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const { searchParams } = new URL(request.url);
  const onlyUnresolved = searchParams.get("unresolved") === "true";

  const responses = await prisma.customerResponse.findMany({
    where: {
      organizationId: ctx.organization.id,
      ...(hasPermission(ctx.role, "invoices:read_all")
        ? {}
        : { invoice: invoiceAccessWhere(ctx.organization.id, ctx.user.id, ctx.role) }),
      ...(onlyUnresolved ? { isResolved: false, authorType: "CLIENT" } : {}),
    },
    include: {
      invoice: {
        select: {
          id: true,
          invoiceNumber: true,
          currency: true,
          totalCents: true,
          paidCents: true,
          dueDate: true,
          status: true,
          client: {
            select: { companyName: true, contactName: true, email: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ responses });
}
