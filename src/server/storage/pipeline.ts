import "server-only";
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { AppError } from "@/server/errors";
import { logger } from "@/server/logger";
import { createSupabaseAdminClient } from "@/server/supabase/admin";
import { DECLARED_TYPES, UPLOAD_KINDS, type UploadKind } from "./kinds";
import { looksLikeCompletePdf, sniffFileType } from "./sniff";

/*
 * Two-step upload pipeline (docs/ARCHITECTURE.md §18).
 *
 *  1. prepareUpload: after the caller authorised the user, issue a single-use
 *     signed upload URL for a quarantine path `incoming/<userId>/<uuid>`.
 *     The browser uploads directly to Supabase Storage (no body-size limits on
 *     the app server; nothing in `incoming` is ever served).
 *  2. finalizeUpload: download the quarantined bytes, check the real type
 *     (magic bytes) and size, re-encode images (strips EXIF/GPS, rejects
 *     malformed images), write to the final bucket and delete the quarantine
 *     object. Only then is a database row created by the caller.
 */

const INCOMING = "incoming";

export type PreparedUpload = { path: string; token: string };
export type FinalizedFile = {
  bucket: string;
  path: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
};

export async function prepareUpload(
  userId: string,
  kind: UploadKind,
  declared: { mimeType: string; sizeBytes: number },
): Promise<PreparedUpload> {
  const cfg = UPLOAD_KINDS[kind];
  if (
    !(DECLARED_TYPES as readonly string[]).includes(declared.mimeType) ||
    (declared.mimeType === "application/pdf" && !cfg.allowPdf)
  ) {
    throw new AppError("UNSUPPORTED_FILE_TYPE", "That file type isn't accepted.");
  }
  if (
    !Number.isFinite(declared.sizeBytes) ||
    declared.sizeBytes <= 0 ||
    declared.sizeBytes > cfg.maxBytes
  ) {
    throw new AppError(
      "FILE_TOO_LARGE",
      `Files must be under ${Math.round(cfg.maxBytes / 1024 / 1024)} MB.`,
    );
  }
  const path = `${userId}/${randomUUID()}`;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from(INCOMING).createSignedUploadUrl(path);
  if (error || !data) {
    logger.error(
      { event: "upload.prepare_failed", err: error },
      "Could not create signed upload URL",
    );
    throw new AppError("INTERNAL", "Upload couldn't be started. Please try again.");
  }
  return { path, token: data.token };
}

export async function finalizeUpload(
  userId: string,
  kind: UploadKind,
  incomingPath: string,
  destinationPrefix: string,
): Promise<FinalizedFile> {
  // The quarantine path must belong to this user and be one we issued.
  if (!new RegExp(`^${userId}/[0-9a-f-]{36}$`).test(incomingPath)) {
    throw new AppError("FORBIDDEN", "You don't have permission to do that.");
  }
  const cfg = UPLOAD_KINDS[kind];
  const admin = createSupabaseAdminClient();
  const removeIncoming = () => admin.storage.from(INCOMING).remove([incomingPath]);

  try {
    const { data: blob, error } = await admin.storage.from(INCOMING).download(incomingPath);
    if (error || !blob)
      throw new AppError("NOT_FOUND", "The upload wasn't found. Please try again.");
    const input = new Uint8Array(await blob.arrayBuffer());
    if (input.byteLength === 0 || input.byteLength > cfg.maxBytes) {
      throw new AppError(
        "FILE_TOO_LARGE",
        `Files must be under ${Math.round(cfg.maxBytes / 1024 / 1024)} MB.`,
      );
    }

    const sniffed = sniffFileType(input);
    let output: Buffer;
    let mimeType: string;
    let ext: string;

    if (sniffed === "application/pdf") {
      if (!cfg.allowPdf || !looksLikeCompletePdf(input)) {
        throw new AppError("UNSUPPORTED_FILE_TYPE", "That file type isn't accepted.");
      }
      output = Buffer.from(input);
      mimeType = "application/pdf";
      ext = "pdf";
    } else if (sniffed) {
      try {
        output = await sharp(input, { limitInputPixels: 50_000_000, failOn: "error" })
          .rotate() // apply EXIF orientation before metadata is dropped
          .resize({
            width: cfg.maxDimension,
            height: cfg.maxDimension,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: cfg.quality })
          .toBuffer(); // sharp drops EXIF/GPS/ICC metadata unless asked to keep it
      } catch {
        throw new AppError(
          "UNSUPPORTED_FILE_TYPE",
          "That image couldn't be read. Try a different photo.",
        );
      }
      mimeType = "image/webp";
      ext = "webp";
    } else {
      throw new AppError("UNSUPPORTED_FILE_TYPE", "That file type isn't accepted.");
    }

    const finalPath = `${destinationPrefix}/${randomUUID()}.${ext}`;
    const upload = await admin.storage.from(cfg.bucket).upload(finalPath, output, {
      contentType: mimeType,
      cacheControl: cfg.bucket === "public-media" ? "31536000" : "0",
      upsert: false,
    });
    if (upload.error) {
      logger.error(
        { event: "upload.store_failed", err: upload.error },
        "Could not store validated file",
      );
      throw new AppError("INTERNAL", "Upload failed. Please try again.");
    }
    return {
      bucket: cfg.bucket,
      path: finalPath,
      mimeType,
      sizeBytes: output.byteLength,
      sha256: createHash("sha256").update(output).digest("hex"),
    };
  } finally {
    await removeIncoming();
  }
}

/** Deletes a stored object (e.g. replaced photo, removed draft document). Best effort, logged. */
export async function deleteStoredObject(
  bucket: "public-media" | "verification-documents",
  path: string,
): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.storage.from(bucket).remove([path]);
  if (error)
    logger.warn({ event: "storage.delete_failed", bucket }, "Could not delete stored object");
}

/** Short-lived signed URL for a private object. Callers must authorise (and audit) first. */
export async function signedUrlFor(
  bucket: "verification-documents",
  path: string,
  seconds = 60,
): Promise<string> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from(bucket).createSignedUrl(path, seconds);
  if (error || !data) throw new AppError("INTERNAL", "The file couldn't be opened.");
  return data.signedUrl;
}
