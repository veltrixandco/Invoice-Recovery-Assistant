import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { encryptWhatsAppToken } from "@/lib/whatsapp";

const schema = z.object({ code: z.string().min(10), businessAccountId: z.string().min(5), phoneNumberId: z.string().min(5) });
export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: ctx.organization.id } });
  const phaseReady = process.env.WHATSAPP_PHASE2_ENABLED === "true";
  return NextResponse.json({ phaseReady, connected: phaseReady && org.whatsappEnabled, businessAccountId: org.whatsappBusinessAccountId, phoneNumberId: org.whatsappPhoneNumberId, displayPhone: org.whatsappDisplayPhone, fallbackToEmail: org.whatsappFallbackToEmail, monthlyLimit: org.whatsappMonthlyLimit });
}
export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "org:manage_settings")) return jsonError("Permission denied", 403);
    if (process.env.WHATSAPP_PHASE2_ENABLED !== "true") return jsonError("WhatsApp onboarding is gated until the Meta Embedded Signup v5 rollout is complete.", 503);
    const { code, businessAccountId, phoneNumberId } = schema.parse(await request.json());
    const appId = process.env.META_APP_ID, appSecret = process.env.META_APP_SECRET, redirectUri = process.env.META_EMBEDDED_SIGNUP_REDIRECT_URI;
    if (!appId || !appSecret || !redirectUri) return jsonError("Meta Embedded Signup is not configured by the platform.", 503);
    const exchange = new URL("https://graph.facebook.com/v22.0/oauth/access_token");
    exchange.search = new URLSearchParams({ client_id: appId, client_secret: appSecret, code, redirect_uri: redirectUri }).toString();
    const response = await fetch(exchange);
    const data = await response.json() as { access_token?: string };
    if (!response.ok || !data.access_token) return jsonError("Meta authorization could not be verified.", 400);
    const longLivedUrl = new URL("https://graph.facebook.com/v22.0/oauth/access_token");
    longLivedUrl.search = new URLSearchParams({ grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: data.access_token }).toString();
    const longLivedResponse = await fetch(longLivedUrl);
    const longLived = await longLivedResponse.json() as { access_token?: string };
    if (!longLivedResponse.ok || !longLived.access_token) return jsonError("Meta did not grant a long-lived business access token.", 400);
    const verify = await fetch(`https://graph.facebook.com/v22.0/${encodeURIComponent(businessAccountId)}/phone_numbers?fields=id,display_phone_number&access_token=${encodeURIComponent(longLived.access_token)}`);
    const assets = await verify.json() as { data?: Array<{ id: string; display_phone_number: string }> };
    const phone = assets.data?.find(item => item.id === phoneNumberId);
    if (!verify.ok || !phone) return jsonError("The selected WhatsApp number is not accessible from this business account.", 403);
    await prisma.organization.update({ where: { id: ctx.organization.id }, data: {
      whatsappEnabled: true, whatsappBusinessAccountId: businessAccountId, whatsappPhoneNumberId: phoneNumberId,
      whatsappDisplayPhone: phone.display_phone_number, whatsappAccessToken: encryptWhatsAppToken(longLived.access_token),
    } });
    return NextResponse.json({ connected: true, displayPhone: phone.display_phone_number });
  } catch (error) { return handleApiError(error); }
}
export async function DELETE() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "org:manage_settings")) return jsonError("Permission denied", 403);
  await prisma.organization.update({ where: { id: ctx.organization.id }, data: { whatsappEnabled: false, whatsappBusinessAccountId: null, whatsappPhoneNumberId: null, whatsappDisplayPhone: null, whatsappAccessToken: null } });
  return NextResponse.json({ connected: false });
}
export async function PATCH(request: Request) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "org:manage_settings")) return jsonError("Permission denied", 403);
  const data = z.object({ fallbackToEmail: z.boolean().optional(), monthlyLimit: z.number().int().min(1).max(50000).optional() }).parse(await request.json());
  const org = await prisma.organization.update({ where: { id: ctx.organization.id }, data: { ...(data.fallbackToEmail !== undefined ? { whatsappFallbackToEmail: data.fallbackToEmail } : {}), ...(data.monthlyLimit !== undefined ? { whatsappMonthlyLimit: data.monthlyLimit } : {}) }, select: { whatsappFallbackToEmail: true, whatsappMonthlyLimit: true } });
  return NextResponse.json(org);
}
