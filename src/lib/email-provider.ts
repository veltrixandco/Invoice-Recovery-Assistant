import crypto from "crypto";
import nodemailer from "nodemailer";

export type EmailProviderMode = "RESEND" | "POSTMARK" | "SMTP" | "LOCAL_OUTBOX";

export function detectEmailProvider(): EmailProviderMode {
  if (process.env.RESEND_API_KEY) return "RESEND";
  if (process.env.POSTMARK_SERVER_TOKEN) return "POSTMARK";
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return "SMTP";
  }
  return "LOCAL_OUTBOX";
}

export function buildPlatformSenderAddress(orgName: string): {
  fromAddress: string;
  platformEmail: string;
} {
  const platformEmail =
    process.env.PLATFORM_FROM_EMAIL ||
    process.env.SMTP_FROM ||
    "reminders@invoicerecovery.local";
  const safeOrg = orgName.replace(/["<>]/g, "").trim() || "Invoice Recovery";
  return {
    fromAddress: `"${safeOrg} via Invoice Recovery" <${platformEmail}>`,
    platformEmail,
  };
}

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export async function dispatchViaProvider(params: {
  to: string;
  orgName: string;
  replyTo?: string | null;
  subject: string;
  text: string;
  attachments?: EmailAttachment[];
}): Promise<{
  deliveryMode: EmailProviderMode;
  status: "SENT" | "FAILED";
  providerMessageId?: string;
  error?: string;
}> {
  const mode = detectEmailProvider();
  const { fromAddress, platformEmail } = buildPlatformSenderAddress(params.orgName);

  if (mode === "LOCAL_OUTBOX") {
    return {
      deliveryMode: "LOCAL_OUTBOX",
      status: "FAILED",
      error: "No email provider is configured. Configure Resend, Postmark, or SMTP before sending.",
    };
  }

  if (mode === "RESEND") {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.to],
          reply_to: params.replyTo || undefined,
          subject: params.subject,
          text: params.text,
          ...(params.attachments?.length
            ? {
                attachments: params.attachments.map((att) => ({
                  filename: att.filename,
                  content: att.content.toString("base64"),
                })),
              }
            : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          deliveryMode: "RESEND",
          status: "FAILED",
          error: json.message || `Resend error (${res.status})`,
        };
      }
      return {
        deliveryMode: "RESEND",
        status: "SENT",
        providerMessageId: json.id,
      };
    } catch (err) {
      return {
        deliveryMode: "RESEND",
        status: "FAILED",
        error: err instanceof Error ? err.message : "Resend request failed",
      };
    }
  }

  if (mode === "POSTMARK") {
    try {
      const res = await fetch("https://api.postmarkapp.com/email", {
        method: "POST",
        headers: {
          "X-Postmark-Server-Token": process.env.POSTMARK_SERVER_TOKEN!,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          From: platformEmail,
          To: params.to,
          ReplyTo: params.replyTo || undefined,
          Subject: params.subject,
          TextBody: params.text,
          ...(params.attachments?.length
            ? {
                Attachments: params.attachments.map((att) => ({
                  Name: att.filename,
                  Content: att.content.toString("base64"),
                  ContentType: att.contentType,
                })),
              }
            : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          deliveryMode: "POSTMARK",
          status: "FAILED",
          error: json.Message || `Postmark error (${res.status})`,
        };
      }
      return {
        deliveryMode: "POSTMARK",
        status: "SENT",
        providerMessageId: json.MessageID,
      };
    } catch (err) {
      return {
        deliveryMode: "POSTMARK",
        status: "FAILED",
        error: err instanceof Error ? err.message : "Postmark request failed",
      };
    }
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const info = await transporter.sendMail({
      from: fromAddress,
      to: params.to,
      replyTo: params.replyTo || undefined,
      subject: params.subject,
      text: params.text,
      ...(params.attachments?.length
        ? {
            attachments: params.attachments.map((att) => ({
              filename: att.filename,
              content: att.content,
              contentType: att.contentType,
            })),
          }
        : {}),
    });

    return {
      deliveryMode: "SMTP",
      status: "SENT",
      providerMessageId: info.messageId,
    };
  } catch (err) {
    return {
      deliveryMode: "SMTP",
      status: "FAILED",
      error: err instanceof Error ? err.message : "SMTP dispatch failed",
    };
  }
}

export function verifyEmailWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string
): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(signature.replace(/^sha256=/, ""), "hex")
    );
  } catch {
    return false;
  }
}
