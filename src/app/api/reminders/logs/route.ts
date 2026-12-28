import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const logs = await prisma.reminderLog.findMany({
    where: { organizationId: ctx.organization.id },
    include: {
      invoice: {
        select: {
          id: true,
          invoiceNumber: true,
          client: { select: { companyName: true } },
        },
      },
      rule: { select: { name: true } },
    },
    orderBy: { sentAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ logs });
}
