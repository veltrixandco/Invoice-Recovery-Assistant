import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getSessionContext } from "@/lib/auth";
import { computeCurrencySummaries } from "@/lib/ar";
import { formatMoney } from "@/lib/currencies";
import { hasPermission, invoiceAccessWhere } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";
import { getPlanDefinition } from "@/lib/plans";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "reports:export")) {
    return jsonError("Permission denied: cannot export reports", 403);
  }
  if (!getPlanDefinition(ctx.organization.planTier).limits.advancedReports) {
    return jsonError("PDF reports are available on the Growth and Team plans", 403);
  }

  const invWhere = invoiceAccessWhere(ctx.organization.id, ctx.user.id, ctx.role);
  const [invoices, payments, sentCount, failedCount] = await Promise.all([
    prisma.invoice.findMany({ where: invWhere }),
    prisma.paymentRecord.findMany({ where: { organizationId: ctx.organization.id } }),
    prisma.reminderLog.count({
      where: { organizationId: ctx.organization.id, status: "SENT" },
    }),
    prisma.reminderLog.count({
      where: { organizationId: ctx.organization.id, status: "FAILED" },
    }),
  ]);

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const summaries = computeCurrencySummaries(invoices, payments, monthStart, now, now);

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let y = 790;
  const left = 50;

  page.drawText(`${ctx.organization.name} — Accounts Receivable Report`, {
    x: left,
    y,
    size: 16,
    font: bold,
    color: rgb(0.1, 0.12, 0.2),
  });
  y -= 18;
  page.drawText(`Generated: ${now.toISOString().slice(0, 10)}`, {
    x: left,
    y,
    size: 9,
    font,
    color: rgb(0.4, 0.45, 0.5),
  });
  y -= 28;

  for (const cs of summaries) {
    page.drawText(`Currency: ${cs.currency}`, { x: left, y, size: 12, font: bold });
    y -= 16;
    page.drawText(
      `Outstanding: ${formatMoney(cs.totalOutstandingCents, cs.currency)}  |  Overdue: ${formatMoney(cs.overdueCents, cs.currency)}  |  Collected This Month: ${formatMoney(cs.collectedThisMonthCents, cs.currency)}`,
      { x: left, y, size: 9, font }
    );
    y -= 14;
    page.drawText(
      `Ageing — Not Due: ${formatMoney(cs.aging.CURRENT.amountCents, cs.currency)} | 1-30d: ${formatMoney(cs.aging.DAYS_1_30.amountCents, cs.currency)} | 31-60d: ${formatMoney(cs.aging.DAYS_31_60.amountCents, cs.currency)} | 61-90d: ${formatMoney(cs.aging.DAYS_61_90.amountCents, cs.currency)} | 90+d: ${formatMoney(cs.aging.DAYS_90_PLUS.amountCents, cs.currency)}`,
      { x: left, y, size: 8, font, color: rgb(0.3, 0.35, 0.4) }
    );
    y -= 24;
  }

  page.drawText("Reminder Delivery Performance", { x: left, y, size: 12, font: bold });
  y -= 16;
  page.drawText(
    `Sent: ${sentCount} | Failed/Bounced: ${failedCount}`,
    { x: left, y, size: 9, font }
  );

  const bytes = await pdfDoc.save();
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="ar-report-${now.toISOString().slice(0, 10)}.pdf"`,
    },
  });
}
