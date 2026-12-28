import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { generateInvoicePdfBuffer } from "@/lib/invoice-pdf";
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

  const pdfBuffer = await generateInvoicePdfBuffer(invoice);

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`,
    },
  });
}
