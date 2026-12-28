const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/csv",
]);

const MAX_FILE_BYTES = 1_000_000; // 1 MB

export function validateAttachmentUpload(params: {
  fileName: string;
  mimeType: string;
  byteSize: number;
}): { valid: boolean; error?: string } {
  if (!params.fileName || params.fileName.length > 160) {
    return { valid: false, error: "Invalid attachment file name" };
  }
  if (!ALLOWED_MIME_TYPES.has(params.mimeType.toLowerCase())) {
    return {
      valid: false,
      error: "Unsupported file type. Allowed: PDF, PNG, JPEG, CSV.",
    };
  }
  if (params.byteSize <= 0 || params.byteSize > MAX_FILE_BYTES) {
    return {
      valid: false,
      error: "Attachment exceeds maximum size of 1 MB.",
    };
  }
  return { valid: true };
}
