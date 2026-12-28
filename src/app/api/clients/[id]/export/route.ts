import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { computeBalanceCents, computeEffectiveStatus } from "@/lib/ar";
import { hasPermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "reports:export")) {
    return jsonError("Permission denied: cannot export customer history", 403);
  }

  const { id } = await context.params;
  const client = await prisma.client.findFirst({
    where: { id, organizationId: ctx.organization.id },
    include: {
      invoices: { orderBy: { dueDate: "asc" } },
    },
  });
  if (!client) return jsonError("Client not found", 404);

  const now = new Date();
  const header = [
    "Company",
    "Invoice Number",
    "Currency",
    "Total",
    "Paid",
    "Balance Due",
    "Due Date",
    "Status",
  ].join(",");

  const rows = client.invoices.map((inv) =>
    [
      `"${client.companyName.replace(/"/g, '""')}"`,
      inv.invoiceNumber,
      inv.currency,
      (inv.totalCents / 100).toFixed(2),
      (inv.paidCents / 100).toFixed(2),
      (computeBalanceCents(inv) / 100).toFixed(2),
      inv.dueDate.toISOString().slice(0, 10),
      computeEffectiveStatus(inv, now),
    ].join(",")
  );

  return new NextResponse([header, ...rows].join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="customer-${client.id}-history.csv"`,
    },
  });
}
