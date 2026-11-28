/**
 * Upload kinds: where a validated file ends up and what is allowed.
 * Images are always re-encoded to WebP (strips EXIF/GPS metadata).
 */
export type UploadKind = "providerPhoto" | "portfolio" | "verificationDocument";

export type UploadKindConfig = {
  bucket: "public-media" | "verification-documents";
  maxBytes: number;
  allowPdf: boolean;
  /** Longest image edge after re-encoding. */
  maxDimension: number;
  quality: number;
};

export const UPLOAD_KINDS: Record<UploadKind, UploadKindConfig> = {
  providerPhoto: {
    bucket: "public-media",
    maxBytes: 8 * 1024 * 1024,
    allowPdf: false,
    maxDimension: 800,
    quality: 82,
  },
  portfolio: {
    bucket: "public-media",
    maxBytes: 8 * 1024 * 1024,
    allowPdf: false,
    maxDimension: 1600,
    quality: 80,
  },
  // Identity documents keep more detail so staff can read them.
  verificationDocument: {
    bucket: "verification-documents",
    maxBytes: 10 * 1024 * 1024,
    allowPdf: true,
    maxDimension: 2400,
    quality: 88,
  },
};

export const DECLARED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
