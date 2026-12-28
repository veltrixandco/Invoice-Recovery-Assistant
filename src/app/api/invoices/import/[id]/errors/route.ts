import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const { id } = await context.params;
  const job = await prisma.importJob.findFirst({
    where: { id, organizationId: ctx.organization.id },
  });
  if (!job) return jsonError("Import job not found", 404);

  const errors: Array<{ row: number; column: string; message: string }> =
    job.errorReportJson ? JSON.parse(job.errorReportJson) : [];

  const csvLines = [
    "Row,Column,Error",
    ...errors.map(
      (e) => `${e.row},"${e.column}","${e.message.replace(/"/g, '""')}"`
    ),
  ];

  return new NextResponse(csvLines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="import-errors-${job.id}.csv"`,
    },
  });
}
