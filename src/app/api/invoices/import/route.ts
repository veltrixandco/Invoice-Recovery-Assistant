import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { isSupportedCurrency } from "@/lib/currencies";
import { getPlanDefinition } from "@/lib/plans";
import { hasPermission } from "@/lib/rbac";
import { createOrgNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const mappingSchema = z.object({
  invoiceNumber: z.string().min(1),
  customerName: z.string().min(1),
  customerEmail: z.string().min(1),
  amount: z.string().min(1),
  currency: z.string().optional(),
  issueDate: z.string().optional(),
  dueDate: z.string().min(1),
  paidAmount: z.string().optional(),
  status: z.string().optional(),
});

const importRequestSchema = z.object({
  action: z.enum(["VALIDATE", "EXECUTE"]).default("EXECUTE"),
  fileName: z.string().trim().max(160).default("import.csv"),
  csv: z.string().min(5, "CSV content is required").max(2_000_000),
  mapping: mappingSchema.optional(),
});

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const jobs = await prisma.importJob.findMany({
    where: { organizationId: ctx.organization.id },
    select: {
      id: true,
      fileName: true,
      status: true,
      totalRows: true,
      importedCount: true,
      skippedCount: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return NextResponse.json({ jobs });
}

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "invoices:write")) {
      return jsonError("Permission denied: cannot import invoices", 403);
    }

    const plan = getPlanDefinition(ctx.organization.planTier);
    if (!plan.limits.csvImport && ctx.organization.subscriptionStatus !== "TRIALING") {
      return jsonError(
        "CSV import is available on the Growth and Team plans (or during your free trial).",
        403
      );
    }

    const body = await request.json();
    const payload = importRequestSchema.parse(body);

    const lines = payload.csv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) {
      return jsonError(
        "CSV must include a header row and at least one invoice row",
        400
      );
    }

    const headers = parseCsvLine(lines[0]);
    const headerIdx = new Map(headers.map((h, i) => [h, i]));

    const autoCol = (row: string[], ...candidates: string[]) => {
      for (const c of candidates) {
        const idx = headers.findIndex(
          (h) => h.toLowerCase().replace(/[^a-z0-9]/g, "") === c
        );
        if (idx !== -1) return row[idx] ?? "";
      }
      return "";
    };

    const getVal = (row: string[], mappedHeader: string | undefined, ...fallbackKeys: string[]) => {
      if (mappedHeader && headerIdx.has(mappedHeader)) {
        return row[headerIdx.get(mappedHeader)!] ?? "";
      }
      return autoCol(row, ...fallbackKeys);
    };

    const existingInvoices = await prisma.invoice.findMany({
      where: { organizationId: ctx.organization.id },
      select: { invoiceNumber: true },
    });
    const existingNums = new Set(existingInvoices.map((i) => i.invoiceNumber));
    const seenInFile = new Set<string>();

    const dataLines = lines.slice(1);
    const errors: Array<{ row: number; column: string; message: string }> = [];
    const validRows: Array<{
      invoiceNumber: string;
      customerName: string;
      customerEmail: string;
      totalCents: number;
      paidCents: number;
      currency: string;
      issueDate: Date;
      dueDate: Date;
      status: string;
    }> = [];

    for (let i = 0; i < dataLines.length; i++) {
      const rowNum = i + 2;
      const cells = parseCsvLine(dataLines[i]);

      const invoiceNumber = getVal(cells, payload.mapping?.invoiceNumber, "invoicenumber", "invoice", "number");
      const customerName = getVal(cells, payload.mapping?.customerName, "customername", "clientcompany", "company", "companyname");
      const customerEmail = getVal(cells, payload.mapping?.customerEmail, "customeremail", "clientemail", "email").toLowerCase();
      const amountRaw = getVal(cells, payload.mapping?.amount, "amount", "invoiceamount", "total", "subtotal");
      const currency = (getVal(cells, payload.mapping?.currency, "currency") || ctx.organization.baseCurrency).toUpperCase();
      const issueDateStr = getVal(cells, payload.mapping?.issueDate, "issuedate", "issue") || new Date().toISOString().slice(0, 10);
      const dueDateStr = getVal(cells, payload.mapping?.dueDate, "duedate", "due");
      const paidRaw = getVal(cells, payload.mapping?.paidAmount, "paidamount", "paid") || "0";
      const statusRaw = (getVal(cells, payload.mapping?.status, "status", "invoicestatus") || "OPEN").toUpperCase();

      let rowHasError = false;
      const addErr = (column: string, message: string) => {
        errors.push({ row: rowNum, column, message });
        rowHasError = true;
      };

      if (!invoiceNumber) addErr("invoiceNumber", "Missing invoice number");
      else if (existingNums.has(invoiceNumber)) addErr("invoiceNumber", `Duplicate invoice "${invoiceNumber}" already exists`);
      else if (seenInFile.has(invoiceNumber)) addErr("invoiceNumber", `Duplicate invoice "${invoiceNumber}" within CSV`);

      if (!customerName) addErr("customerName", "Missing customer name");
      if (!customerEmail || !EMAIL_RE.test(customerEmail)) addErr("customerEmail", "Invalid or missing email address");
      if (!isSupportedCurrency(currency)) addErr("currency", `Unsupported currency "${currency}"`);

      const totalNum = Number(amountRaw);
      const paidNum = Number(paidRaw);
      if (!Number.isFinite(totalNum) || totalNum <= 0) addErr("amount", "Amount must be a positive number");
      if (!Number.isFinite(paidNum) || paidNum < 0) addErr("paidAmount", "Paid amount must be 0 or positive");

      const issueDate = new Date(issueDateStr);
      const dueDate = new Date(dueDateStr);
      if (Number.isNaN(issueDate.getTime())) addErr("issueDate", "Invalid issue date");
      if (!dueDateStr || Number.isNaN(dueDate.getTime())) addErr("dueDate", "Invalid or missing due date");

      if (rowHasError) continue;

      seenInFile.add(invoiceNumber);
      const totalCents = Math.round(totalNum * 100);
      const paidCents = Math.min(totalCents, Math.round(paidNum * 100));
      const allowedStatuses = ["DRAFT", "OPEN", "SENT", "PARTIALLY_PAID", "PAID", "DISPUTED", "VOID", "WRITTEN_OFF"];
      let status = allowedStatuses.includes(statusRaw) ? statusRaw : "OPEN";
      if (paidCents >= totalCents) status = "PAID";
      else if (paidCents > 0) status = "PARTIALLY_PAID";
      else if (status !== "DRAFT" && dueDate.getTime() < Date.now()) status = "OVERDUE";

      validRows.push({
        invoiceNumber,
        customerName,
        customerEmail,
        totalCents,
        paidCents,
        currency,
        issueDate,
        dueDate,
        status,
      });
    }

    if (payload.action === "VALIDATE") {
      const preview = dataLines.slice(0, 5).map((l) => parseCsvLine(l));
      return NextResponse.json({
        headers,
        preview,
        totalRows: dataLines.length,
        validCount: validRows.length,
        errorCount: errors.length,
        errors: errors.slice(0, 100),
      });
    }

    // Check plan limit before executing
    const activeCount = await prisma.invoice.count({
      where: {
        organizationId: ctx.organization.id,
        archivedAt: null,
        status: { in: ["DRAFT", "OPEN", "SENT", "PARTIALLY_PAID", "OVERDUE", "DISPUTED"] },
      },
    });
    if (activeCount + validRows.length > plan.limits.maxActiveInvoices) {
      return jsonError(
        `Importing ${validRows.length} invoice(s) would exceed your ${plan.name} plan limit of ${plan.limits.maxActiveInvoices} active invoices.`,
        403
      );
    }

    for (const row of validRows) {
      let client = await prisma.client.findFirst({
        where: { organizationId: ctx.organization.id, email: row.customerEmail },
      });
      if (!client) {
        client = await prisma.client.create({
          data: {
            organizationId: ctx.organization.id,
            companyName: row.customerName,
            contactName: row.customerName,
            email: row.customerEmail,
            preferredCurrency: row.currency,
          },
        });
      }

      await prisma.invoice.create({
        data: {
          organizationId: ctx.organization.id,
          clientId: client.id,
          invoiceNumber: row.invoiceNumber,
          currency: row.currency,
          subtotalCents: row.totalCents,
          totalCents: row.totalCents,
          paidCents: row.paidCents,
          issueDate: row.issueDate,
          dueDate: row.dueDate,
          status: row.status,
          portalToken: crypto.randomBytes(18).toString("hex"),
        },
      });
    }

    const job = await prisma.importJob.create({
      data: {
        organizationId: ctx.organization.id,
        userId: ctx.user.id,
        fileName: payload.fileName,
        originalCsv: payload.csv,
        status: "COMPLETED",
        totalRows: dataLines.length,
        importedCount: validRows.length,
        skippedCount: dataLines.length - validRows.length,
        errorReportJson: JSON.stringify(errors),
      },
    });

    await createOrgNotification({
      organizationId: ctx.organization.id,
      category: "IMPORT_COMPLETED",
      title: `CSV Import Completed (${payload.fileName})`,
      message: `Imported ${validRows.length} invoice(s), skipped ${job.skippedCount}.`,
      link: `/invoices/import`,
    });

    return NextResponse.json(
      {
        jobId: job.id,
        imported: validRows.length,
        skipped: job.skippedCount,
        errors,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
