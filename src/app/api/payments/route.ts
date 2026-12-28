import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { hasPermission, invoiceAccessWhere } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const payments = await prisma.paymentRecord.findMany({
    where: {
      organizationId: ctx.organization.id,
      ...(hasPermission(ctx.role, "invoices:read_all")
        ? {}
        : { invoice: invoiceAccessWhere(ctx.organization.id, ctx.user.id, ctx.role) }),
    },
    include: {
      invoice: {
        select: {
          id: true,
          invoiceNumber: true,
          client: { select: { companyName: true } },
        },
      },
    },
    orderBy: { paidAt: "desc" },
    take: 200,
  });

  return NextResponse.json({ payments });
}
