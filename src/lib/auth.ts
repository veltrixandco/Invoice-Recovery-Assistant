import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "ira_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getAuthSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    "dev-invoice-recovery-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface SessionPayload {
  userId: string;
  organizationId: string;
  role: string;
  sessionVersion?: number;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    organizationId: payload.organizationId,
    role: payload.role,
    sessionVersion: payload.sessionVersion ?? 1,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getAuthSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (
      typeof payload.userId === "string" &&
      typeof payload.organizationId === "string" &&
      typeof payload.role === "string"
    ) {
      return {
        userId: payload.userId,
        organizationId: payload.organizationId,
        role: payload.role,
        sessionVersion:
          typeof payload.sessionVersion === "number"
            ? payload.sessionVersion
            : 1,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionContext() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const parsed = await verifySessionToken(token);
  if (!parsed) return null;

  const membership = await prisma.membership.findUnique({
    where: {
      userId_organizationId: {
        userId: parsed.userId,
        organizationId: parsed.organizationId,
      },
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          emailVerified: true,
          country: true,
          preferredLanguage: true,
          timezone: true,
          mfaEnabled: true,
          isPlatformAdmin: true,
          sessionVersion: true,
          createdAt: true,
        },
      },
      organization: true,
    },
  });

  if (!membership) return null;
  if (
    parsed.sessionVersion &&
    membership.user.sessionVersion !== parsed.sessionVersion
  ) {
    return null;
  }

  return {
    user: membership.user,
    organization: membership.organization,
    role: membership.role,
  };
}

export function hasWriteRole(role: string): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "MEMBER";
}

export function hasAdminRole(role: string): boolean {
  return role === "OWNER" || role === "ADMIN";
}
