import crypto from "node:crypto";
import { prisma } from "./prisma";

const graph = process.env.META_GRAPH_API_VERSION || "v22.0";
function tokenKey() {
  const secret = process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY || process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("Configure a 32-character WHATSAPP_TOKEN_ENCRYPTION_KEY");
  return crypto.createHash("sha256").update(secret).digest();
}
export function encryptWhatsAppToken(token: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", tokenKey(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return `enc:v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${encrypted.toString("base64url")}`;
}
export function decryptWhatsAppToken(value: string) {
  const [, version, iv, tag, ciphertext] = value.split(":");
  if (version !== "v1" || !iv || !tag || !ciphertext) throw new Error("Unsupported stored WhatsApp credential");
  const decipher = crypto.createDecipheriv("aes-256-gcm", tokenKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}
export function verifyMetaWebhook(raw: string, signature: string | null, appSecret: string) {
  if (!signature?.startsWith("sha256=")) return false;
  const supplied = Buffer.from(signature.slice(7), "hex");
  const expected = crypto.createHmac("sha256", appSecret).update(raw).digest();
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}
export function normalizeWhatsAppNumber(value: string) { return value.replace(/[^\d]/g, ""); }

export async function sendWhatsAppTemplate(input: {
  organizationId: string; clientId: string; invoiceId: string; ruleId: string;
  to: string; templateName: string; languageCode: string; parameters: string[];
  body: string; idempotencyKey: string;
}) {
  if (process.env.WHATSAPP_PHASE2_ENABLED !== "true") return { ok: false, error: "WhatsApp delivery is disabled until the Phase 2 compliance gate is complete." };
  const org = await prisma.organization.findUnique({ where: { id: input.organizationId } });
  if (!org?.whatsappEnabled || !org.whatsappAccessToken || !org.whatsappPhoneNumberId) return { ok: false, error: "WhatsApp Business is not connected." };
  const prior = await prisma.whatsAppMessageLog.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (prior && ["QUEUED", "SENT", "DELIVERED", "READ"].includes(prior.status)) return { ok: true, duplicate: true };
  const thisMonth = new Date(); thisMonth.setUTCDate(1); thisMonth.setUTCHours(0, 0, 0, 0);
  const used = await prisma.whatsAppMessageLog.count({ where: { organizationId: org.id, createdAt: { gte: thisMonth }, direction: "OUTBOUND", status: { in: ["QUEUED", "SENT", "DELIVERED", "READ"] } } });
  if (used >= org.whatsappMonthlyLimit) return { ok: false, error: "WhatsApp monthly message limit reached." };
  const client = await prisma.client.findFirst({ where: { id: input.clientId, organizationId: org.id } });
  if (!client?.whatsappConsentGiven || client.whatsappOptedOut || client.doNotContact || !client.whatsappNumber) return { ok: false, error: "Customer has no active WhatsApp consent." };
  const createData = {
    organizationId: org.id, clientId: client.id, invoiceId: input.invoiceId, ruleId: input.ruleId,
    idempotencyKey: input.idempotencyKey, recipientPhone: normalizeWhatsAppNumber(client.whatsappNumber),
    templateName: input.templateName, body: input.body, status: "QUEUED",
  } as const;
  const created = prior
    ? await prisma.whatsAppMessageLog.update({ where: { id: prior.id }, data: { ...createData, waMessageId: null, errorMessage: null } })
    : await prisma.whatsAppMessageLog.create({ data: createData });
  try {
    const response = await fetch(`https://graph.facebook.com/${graph}/${org.whatsappPhoneNumberId}/messages`, {
      method: "POST", headers: { Authorization: `Bearer ${decryptWhatsAppToken(org.whatsappAccessToken)}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: created.recipientPhone, type: "template", template: {
        name: input.templateName, language: { code: input.languageCode },
        components: [{ type: "body", parameters: input.parameters.map(text => ({ type: "text", text })) }],
      } }),
    });
    const payload = await response.json() as { messages?: Array<{ id: string }>; error?: { message?: string } };
    if (!response.ok) throw new Error(payload.error?.message || `Meta API error (${response.status})`);
    await prisma.whatsAppMessageLog.update({ where: { id: created.id }, data: { status: "SENT", waMessageId: payload.messages?.[0]?.id || null } });
    return { ok: true, messageId: payload.messages?.[0]?.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : "WhatsApp delivery failed";
    await prisma.whatsAppMessageLog.update({ where: { id: created.id }, data: { status: "FAILED", errorMessage: message } });
    return { ok: false, error: message, logId: created.id };
  }
}
