/**
 * Client-side file pre-validation for upload widgets.
 *
 * This is a UX convenience only. The server re-validates size, declared MIME
 * type and actual content (magic bytes) and re-encodes images
 * (docs/SECURITY.md §3.7). Never rely on this check for security.
 */

export type FileRule = {
  /** Allowed MIME types, e.g. ["image/jpeg", "image/png"] */
  accept: readonly string[];
  maxSizeBytes: number;
  maxFiles: number;
};

export type FileRejection =
  { code: "too_large"; name: string } | { code: "bad_type"; name: string } | { code: "too_many" };

export type FileLike = Pick<File, "name" | "size" | "type">;

export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const DOCUMENT_MIME_TYPES = [...IMAGE_MIME_TYPES, "application/pdf"] as const;

export const UPLOAD_RULES = {
  bookingPhotos: { accept: IMAGE_MIME_TYPES, maxSizeBytes: 8 * 1024 * 1024, maxFiles: 10 },
  verificationDocuments: {
    accept: DOCUMENT_MIME_TYPES,
    maxSizeBytes: 10 * 1024 * 1024,
    maxFiles: 8,
  },
  avatar: { accept: IMAGE_MIME_TYPES, maxSizeBytes: 8 * 1024 * 1024, maxFiles: 1 },
} as const satisfies Record<string, FileRule>;

export function validateFiles<T extends FileLike>(
  incoming: readonly T[],
  rule: FileRule,
  alreadySelected = 0,
): { accepted: T[]; rejected: FileRejection[] } {
  const accepted: T[] = [];
  const rejected: FileRejection[] = [];
  let remaining = Math.max(0, rule.maxFiles - alreadySelected);

  for (const file of incoming) {
    if (!rule.accept.includes(file.type)) {
      rejected.push({ code: "bad_type", name: file.name });
      continue;
    }
    if (file.size > rule.maxSizeBytes) {
      rejected.push({ code: "too_large", name: file.name });
      continue;
    }
    if (remaining === 0) {
      if (!rejected.some((r) => r.code === "too_many")) rejected.push({ code: "too_many" });
      continue;
    }
    accepted.push(file);
    remaining -= 1;
  }

  return { accepted, rejected };
}

export function formatMimeList(accept: readonly string[]): string {
  const labels = accept.map((type) => {
    if (type === "application/pdf") return "PDF";
    const sub = type.split("/")[1] ?? type;
    return sub === "jpeg" ? "JPG" : sub.toUpperCase();
  });
  return Array.from(new Set(labels)).join(", ");
}
