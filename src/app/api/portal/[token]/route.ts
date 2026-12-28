import { NextResponse } from "next/server";
import { z } from "zod";
import { computeBalanceCents, computeEffectiveStatus } from "@/lib/ar";
import { prisma } from "@/lib/prisma";
import { createOrgNotification } from "@/lib/notifications";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError, jsonError } from "@/lib/api-utils";

const portalResponseSchema = z.object({
  authorName: z.string().trim().min(2, "Please enter your name").max(100),
  responseType: z.enum([
    "PROMISE_TO_PAY",
    "EXTENSION_REQUEST",
    "DISPUTE",
    "GENERAL_REPLY",
  ]),
  message: z.string().trim().min(3, "Please enter a brief message").max(2000),
  promisedDate: z.string().optional().nullable(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const invoice = await prisma.invoice.findUnique({
    where: { portalToken: token },
    include: {
      organization: {
        select: { name: true, replyToEmail: true, senderEmail: true },
      },
      client: {
        select: { companyName: true, contactName: true },
      },
      payments: {
        select: {
          id: true,
          amountCents: true,
          currency: true,
          paymentMethod: true,
          paidAt: true,
        },
        orderBy: { paidAt: "desc" },
      },
      customerResponses: {
        where: { authorType: "CLIENT" },
        select: {
          id: true,
          authorName: true,
          responseType: true,
          message: true,
          promisedDate: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!invoice) {
    return jsonError("Invoice portal link is invalid or expired", 404);
  }

  return NextResponse.json({
    invoice: {
      invoiceNumber: invoice.invoiceNumber,
      currency: invoice.currency,
      subtotalCents: invoice.subtotalCents,
      taxCents: invoice.taxCents,
      totalCents: invoice.totalCents,
      paidCents: invoice.paidCents,
      balanceCents: computeBalanceCents(invoice),
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      effectiveStatus: computeEffectiveStatus(invoice),
      promisedPaymentDate: invoice.promisedPaymentDate,
      description: invoice.description,
      paymentTerms: invoice.paymentTerms,
      paymentInstructions: invoice.paymentInstructions,
      paymentLink:
        invoice.paymentLink && /^https?:\/\//i.test(invoice.paymentLink)
          ? invoice.paymentLink
          : null,
      organization: invoice.organization,
      client: invoice.client,
      payments: invoice.payments,
      responses: invoice.customerResponses,
    },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`portal:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many submissions. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }
    const { token } = await context.params;
    const invoice = await prisma.invoice.findUnique({
      where: { portalToken: token },
    });

    if (!invoice) {
      return jsonError("Invoice portal link is invalid or expired", 404);
    }

    const body = await request.json();
    const data = portalResponseSchema.parse(body);

    let promisedDate: Date | null = null;
    if (data.promisedDate) {
      promisedDate = new Date(data.promisedDate);
      if (Number.isNaN(promisedDate.getTime())) {
        return jsonError("Invalid promised payment date", 400);
      }
    }

    if (data.responseType === "PROMISE_TO_PAY" && !promisedDate) {
      return jsonError(
        "Please provide the expected payment date for a Promise to Pay",
        400
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const response = await tx.customerResponse.create({
        data: {
          organizationId: invoice.organizationId,
          invoiceId: invoice.id,
          authorType: "CLIENT",
          authorName: data.authorName,
          responseType: data.responseType,
          message: data.message,
          promisedDate,
          isResolved: false,
        },
      });

      if (data.responseType === "DISPUTE") {
        await tx.invoice.update({
          where: { id: invoice.id },
          data: { status: "DISPUTED", remindersPaused: true },
        });
      } else if (promisedDate) {
        await tx.invoice.update({
          where: { id: invoice.id },
          data: { promisedPaymentDate: promisedDate },
        });
      }

      return response;
    });

    if (data.responseType === "DISPUTE") {
      await createOrgNotification({
        organizationId: invoice.organizationId,
        category: "SEQUENCE_PAUSED",
        title: `Dispute flagged on ${invoice.invoiceNumber}`,
        message: `${data.authorName} flagged a dispute. Automated reminders were paused.`,
        link: `/invoices/${invoice.id}`,
      });
    } else if (promisedDate) {
      await createOrgNotification({
        organizationId: invoice.organizationId,
        category: "PAYMENT_PROMISE",
        title: `Payment promise on ${invoice.invoiceNumber}`,
        message: `${data.authorName} promised payment by ${promisedDate.toISOString().slice(0, 10)}.`,
        link: `/invoices/${invoice.id}`,
      });
    }

    return NextResponse.json({ response: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
