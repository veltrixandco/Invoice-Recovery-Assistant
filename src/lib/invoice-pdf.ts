import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { computeBalanceCents, computeEffectiveStatus } from "./ar";
import { formatMoney } from "./currencies";

export interface PdfInvoiceData {
  invoiceNumber: string;
  title: string | null;
  description: string | null;
  currency: string;
  subtotalCents: number;
  discountCents: number;
  taxLabel: string | null;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  issueDate: Date;
  dueDate: Date;
  status: string;
  paymentInstructions: string | null;
  paymentLink: string | null;
  organization: {
    name: string;
    address?: string | null;
    website?: string | null;
    billingEmail?: string | null;
    replyToEmail?: string | null;
  };
  client: {
    companyName: string;
    contactName: string;
    email: string;
    billingAddress?: string | null;
  };
  lineItems?: Array<{
    description: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
}

export async function generateInvoicePdfBuffer(
  invoice: PdfInvoiceData
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let y = 790;
  const left = 50;
  const right = 545;

  // Branded accent bar
  page.drawRectangle({
    x: 0,
    y: 833,
    width: 595.28,
    height: 9,
    color: rgb(0.086, 0.463, 0.325),
  });

  // Header: Business Info
  page.drawText(invoice.organization.name, {
    x: left,
    y,
    size: 18,
    font: bold,
    color: rgb(0.09, 0.145, 0.12),
  });
  page.drawText("INVOICE", {
    x: 455,
    y,
    size: 20,
    font: bold,
    color: rgb(0.086, 0.463, 0.325),
  });
  y -= 18;

  const orgLines = [
    invoice.organization.address,
    invoice.organization.website,
    invoice.organization.billingEmail || invoice.organization.replyToEmail,
  ].filter(Boolean) as string[];

  for (const line of orgLines) {
    page.drawText(line, {
      x: left,
      y,
      size: 9,
      font,
      color: rgb(0.35, 0.4, 0.48),
    });
    y -= 13;
  }

  // Invoice Metadata
  y = Math.min(y, 720);
  page.drawText(`Invoice #: ${invoice.invoiceNumber}`, {
    x: left,
    y,
    size: 10,
    font: bold,
  });
  page.drawText(`Status: ${computeEffectiveStatus(invoice)}`, {
    x: 400,
    y,
    size: 10,
    font: bold,
  });
  y -= 15;
  page.drawText(`Issue Date: ${invoice.issueDate.toISOString().slice(0, 10)}`, {
    x: left,
    y,
    size: 9,
    font,
  });
  page.drawText(`Due Date: ${invoice.dueDate.toISOString().slice(0, 10)}`, {
    x: 400,
    y,
    size: 9,
    font,
  });
  y -= 24;

  // Bill To
  page.drawText("BILL TO:", {
    x: left,
    y,
    size: 9,
    font: bold,
    color: rgb(0.4, 0.45, 0.52),
  });
  y -= 14;
  page.drawText(invoice.client.companyName, {
    x: left,
    y,
    size: 11,
    font: bold,
  });
  y -= 14;
  page.drawText(`${invoice.client.contactName} (${invoice.client.email})`, {
    x: left,
    y,
    size: 9,
    font,
  });
  if (invoice.client.billingAddress) {
    y -= 13;
    page.drawText(invoice.client.billingAddress, {
      x: left,
      y,
      size: 9,
      font,
    });
  }
  y -= 26;

  // Table Header
  page.drawRectangle({
    x: left,
    y: y - 4,
    width: right - left,
    height: 20,
    color: rgb(0.95, 0.96, 0.95),
  });
  page.drawText("Description", { x: left + 6, y: y + 2, size: 9, font: bold });
  page.drawText("Qty", { x: 340, y: y + 2, size: 9, font: bold });
  page.drawText("Unit Price", { x: 390, y: y + 2, size: 9, font: bold });
  page.drawText("Total", { x: 480, y: y + 2, size: 9, font: bold });
  y -= 22;

  const items =
    invoice.lineItems && invoice.lineItems.length > 0
      ? invoice.lineItems
      : [
          {
            description:
              invoice.title || invoice.description || "Services rendered",
            quantity: 1,
            unitPriceCents: invoice.subtotalCents,
            lineTotalCents: invoice.subtotalCents,
          },
        ];

  for (const item of items) {
    if (y < 120) break;
    page.drawText(item.description.slice(0, 52), {
      x: left + 6,
      y,
      size: 9,
      font,
    });
    page.drawText(String(item.quantity), { x: 340, y, size: 9, font });
    page.drawText(formatMoney(item.unitPriceCents, invoice.currency), {
      x: 390,
      y,
      size: 9,
      font,
    });
    page.drawText(formatMoney(item.lineTotalCents, invoice.currency), {
      x: 480,
      y,
      size: 9,
      font,
    });
    y -= 16;
  }

  y -= 14;
  page.drawLine({
    start: { x: 340, y },
    end: { x: right, y },
    thickness: 0.5,
    color: rgb(0.8, 0.84, 0.88),
  });
  y -= 16;

  page.drawText("Subtotal:", { x: 380, y, size: 9, font });
  page.drawText(formatMoney(invoice.subtotalCents, invoice.currency), {
    x: 480,
    y,
    size: 9,
    font,
  });
  y -= 14;

  if (invoice.discountCents > 0) {
    page.drawText("Discount:", { x: 380, y, size: 9, font });
    page.drawText(`-${formatMoney(invoice.discountCents, invoice.currency)}`, {
      x: 480,
      y,
      size: 9,
      font,
    });
    y -= 14;
  }

  if (invoice.taxCents > 0) {
    page.drawText(`${invoice.taxLabel || "Tax"}:`, {
      x: 380,
      y,
      size: 9,
      font,
    });
    page.drawText(formatMoney(invoice.taxCents, invoice.currency), {
      x: 480,
      y,
      size: 9,
      font,
    });
    y -= 14;
  }

  page.drawText("Total:", { x: 380, y, size: 10, font: bold });
  page.drawText(formatMoney(invoice.totalCents, invoice.currency), {
    x: 480,
    y,
    size: 10,
    font: bold,
  });
  y -= 14;

  const balance = computeBalanceCents(invoice);
  page.drawText("Balance Due:", {
    x: 380,
    y,
    size: 10,
    font: bold,
    color: balance > 0 ? rgb(0.75, 0.15, 0.2) : rgb(0.086, 0.463, 0.325),
  });
  page.drawText(formatMoney(balance, invoice.currency), {
    x: 480,
    y,
    size: 10,
    font: bold,
    color: balance > 0 ? rgb(0.75, 0.15, 0.2) : rgb(0.086, 0.463, 0.325),
  });
  y -= 30;

  if (invoice.paymentInstructions) {
    page.drawText("Payment Instructions:", { x: left, y, size: 9, font: bold });
    y -= 13;
    page.drawText(invoice.paymentInstructions.slice(0, 140), {
      x: left,
      y,
      size: 9,
      font,
    });
    y -= 18;
  }

  if (invoice.paymentLink) {
    page.drawText(`Pay Online: ${invoice.paymentLink}`, {
      x: left,
      y,
      size: 9,
      font,
      color: rgb(0.086, 0.463, 0.325),
    });
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
