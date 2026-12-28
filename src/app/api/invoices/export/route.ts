import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { hasPermission, invoiceAccessWhere } from "@/lib/rbac";
import { getPlanDefinition } from "@/lib/plans";
import { computeBalanceCents, computeEffectiveStatus } from "@/lib/ar";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

function csvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "reports:export")) {
    return jsonError("Permission denied: cannot export financial reports", 403);
  }

  const plan = getPlanDefinition(ctx.organization.planTier);
  if (!plan.limits.csvExport) {
    return jsonError(
      "CSV export is available on Starter, Growth, and Team plans",
      403
    );
  }

  const invoices = await prisma.invoice.findMany({
    where: invoiceAccessWhere(ctx.organization.id, ctx.user.id, ctx.role),
    include: { client: true },
    orderBy: { dueDate: "asc" },
  });

  const header = [
    "Invoice Number",
    "Client Company",
    "Contact Name",
    "Contact Email",
    "Currency",
    "Total",
    "Paid",
    "Balance Due",
    "Issue Date",
    "Due Date",
    "Status",
    "Promised Payment Date",
  ].join(",");

  const now = new Date();
  const rows = invoices.map((inv) => {
    const status = computeEffectiveStatus(inv, now);
    const balance = computeBalanceCents(inv);
    return [
      csvCell(inv.invoiceNumber),
      csvCell(inv.client.companyName),
      csvCell(inv.client.contactName),
      csvCell(inv.client.email),
      csvCell(inv.currency),
      csvCell((inv.totalCents / 100).toFixed(2)),
      csvCell((inv.paidCents / 100).toFixed(2)),
      csvCell((balance / 100).toFixed(2)),
      csvCell(inv.issueDate.toISOString().slice(0, 10)),
      csvCell(inv.dueDate.toISOString().slice(0, 10)),
      csvCell(status),
      csvCell(
        inv.promisedPaymentDate
          ? inv.promisedPaymentDate.toISOString().slice(0, 10)
          : ""
      ),
    ].join(",");
  });

  const csv = [header, ...rows].join("\n");
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="invoices-ar-export.csv"`,
    },
  });
}
