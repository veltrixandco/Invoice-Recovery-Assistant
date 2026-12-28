import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { error: message, ...(details ? { details } : {}) },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    return jsonError(
      err.issues[0]?.message || "Invalid request payload",
      400,
      err.issues
    );
  }
  if (err instanceof Error) {
    console.error("Unhandled API error", err);
    return jsonError(
      process.env.NODE_ENV === "production"
        ? "An unexpected server error occurred"
        : err.message,
      500
    );
  }
  return jsonError("Internal server error", 500);
}
