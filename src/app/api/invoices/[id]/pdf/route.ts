import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getSessionContext } from "@/lib/auth";
import { formatMoney } from "@/lib/currencies";
import { computeBalanceCents, computeEffectiveStatus } from "@/lib/ar";
import { invoiceAccessWhere } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const { id } = await context.params;
  const invoice = await prisma.invoice.findFirst({
    where: {
      id,
      ...invoiceAccessWhere(ctx.organization.id, ctx.user.id, ctx.role),
    },
    include: {
      organization: true,
      client: true,
      lineItems: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!invoice) return jsonError("Invoice not found", 404);

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let y = 790;
  const left = 50;
  const right = 545;

  // Header: Business Info
  page.drawText(invoice.organization.name, {
    x: left,
    y,
    size: 18,
    font: bold,
    color: rgb(0.1, 0.12, 0.2),
  });
  page.drawText("INVOICE", {
    x: 455,
    y,
    size: 20,
    font: bold,
    color: rgb(0.31, 0.27, 0.9),
  });
  y -= 18;

  const orgLines = [
    invoice.organization.address,
    invoice.organization.website,
    invoice.organization.billingEmail || invoice.organization.replyToEmail,
  ].filter(Boolean) as string[];

  for (const line of orgLines) {
    page.drawText(line, { x: left, y, size: 9, font, color: rgb(0.35, 0.4, 0.48) });
    y -= 13;
  }

  // Invoice Metadata
  y = Math.min(y, 720);
  page.drawText(`Invoice #: ${invoice.invoiceNumber}`, { x: left, y, size: 10, font: bold });
  page.drawText(`Status: ${computeEffectiveStatus(invoice)}`, { x: 400, y, size: 10, font: bold });
  y -= 15;
  page.drawText(`Issue Date: ${invoice.issueDate.toISOString().slice(0, 10)}`, { x: left, y, size: 9, font });
  page.drawText(`Due Date: ${invoice.dueDate.toISOString().slice(0, 10)}`, { x: 400, y, size: 9, font });
  y -= 24;

  // Bill To
  page.drawText("BILL TO:", { x: left, y, size: 9, font: bold, color: rgb(0.4, 0.45, 0.52) });
  y -= 14;
  page.drawText(invoice.client.companyName, { x: left, y, size: 11, font: bold });
  y -= 14;
  page.drawText(`${invoice.client.contactName} (${invoice.client.email})`, { x: left, y, size: 9, font });
  if (invoice.client.billingAddress) {
    y -= 13;
    page.drawText(invoice.client.billingAddress, { x: left, y, size: 9, font });
  }
  y -= 26;

  // Table Header
  page.drawRectangle({ x: left, y: y - 4, width: right - left, height: 20, color: rgb(0.95, 0.96, 0.98) });
  page.drawText("Description", { x: left + 6, y: y + 2, size: 9, font: bold });
  page.drawText("Qty", { x: 340, y: y + 2, size: 9, font: bold });
  page.drawText("Unit Price", { x: 390, y: y + 2, size: 9, font: bold });
  page.drawText("Total", { x: 480, y: y + 2, size: 9, font: bold });
  y -= 22;

  const items =
    invoice.lineItems.length > 0
      ? invoice.lineItems
      : [
          {
            description: invoice.title || invoice.description || "Services rendered",
            quantity: 1,
            unitPriceCents: invoice.subtotalCents,
            lineTotalCents: invoice.subtotalCents,
          },
        ];

  for (const item of items) {
    page.drawText(item.description.slice(0, 52), { x: left + 6, y, size: 9, font });
    page.drawText(String(item.quantity), { x: 340, y, size: 9, font });
    page.drawText(formatMoney(item.unitPriceCents, invoice.currency), { x: 390, y, size: 9, font });
    page.drawText(formatMoney(item.lineTotalCents, invoice.currency), { x: 480, y, size: 9, font });
    y -= 16;
  }

  y -= 14;
  page.drawLine({ start: { x: 340, y }, end: { x: right, y }, thickness: 0.5, color: rgb(0.8, 0.84, 0.88) });
  y -= 16;

  page.drawText("Subtotal:", { x: 380, y, size: 9, font });
  page.drawText(formatMoney(invoice.subtotalCents, invoice.currency), { x: 480, y, size: 9, font });
  y -= 14;

  if (invoice.discountCents > 0) {
    page.drawText("Discount:", { x: 380, y, size: 9, font });
    page.drawText(`-${formatMoney(invoice.discountCents, invoice.currency)}`, { x: 480, y, size: 9, font });
    y -= 14;
  }

  if (invoice.taxCents > 0) {
    page.drawText(`${invoice.taxLabel || "Tax"}:`, { x: 380, y, size: 9, font });
    page.drawText(formatMoney(invoice.taxCents, invoice.currency), { x: 480, y, size: 9, font });
    y -= 14;
  }

  page.drawText("Total:", { x: 380, y, size: 10, font: bold });
  page.drawText(formatMoney(invoice.totalCents, invoice.currency), { x: 480, y, size: 10, font: bold });
  y -= 14;

  page.drawText("Balance Due:", { x: 380, y, size: 10, font: bold, color: rgb(0.75, 0.15, 0.2) });
  page.drawText(formatMoney(computeBalanceCents(invoice), invoice.currency), {
    x: 480,
    y,
    size: 10,
    font: bold,
    color: rgb(0.75, 0.15, 0.2),
  });
  y -= 30;

  if (invoice.paymentInstructions) {
    page.drawText("Payment Instructions:", { x: left, y, size: 9, font: bold });
    y -= 13;
    page.drawText(invoice.paymentInstructions.slice(0, 120), { x: left, y, size: 9, font });
    y -= 18;
  }

  if (invoice.paymentLink) {
    page.drawText(`Pay Online: ${invoice.paymentLink}`, {
      x: left,
      y,
      size: 9,
      font,
      color: rgb(0.25, 0.3, 0.8),
    });
  }

  const pdfBytes = await pdfDoc.save();

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`,
    },
  });
}
