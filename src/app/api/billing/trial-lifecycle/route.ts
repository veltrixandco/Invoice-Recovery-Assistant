import { NextResponse } from "next/server";
import { runTrialLifecycle } from "@/lib/trial-lifecycle";
import { jsonError } from "@/lib/api-utils";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return jsonError("Trial lifecycle job is not configured", 503);
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return jsonError("Unauthorized", 401);
  }
  const result = await runTrialLifecycle();
  return NextResponse.json({ ok: true, ...result });
}
