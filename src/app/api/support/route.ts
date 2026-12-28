import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";

const supportSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(4000),
});

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext().catch(() => null);
    const body = await request.json();
    const data = supportSchema.parse(body);

    const ticket = await prisma.supportRequest.create({
      data: {
        organizationId: ctx?.organization.id ?? null,
        userId: ctx?.user.id ?? null,
        name: data.name,
        email: data.email,
        subject: data.subject,
        message: data.message,
        status: "OPEN",
      },
    });

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
