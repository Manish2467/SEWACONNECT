"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { prepareUploadAction, type UploadTarget } from "../actions";

type Finalize = (incomingPath: string) => Promise<{ ok: true } | { ok: false; message: string }>;

/**
 * Two-step upload: ask the server for a single-use signed URL, upload the file
 * straight to the private quarantine bucket, then ask the server to validate
 * and publish it (docs/ARCHITECTURE.md §18).
 */
export function useDirectUpload(target: UploadTarget) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File, finalize: Finalize): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const prepared = await prepareUploadAction({
        target,
        mimeType: file.type,
        sizeBytes: file.size,
      });
      if (!prepared.ok) {
        setError(prepared.message);
        return false;
      }
      const supabase = createSupabaseBrowserClient();
      const { error: uploadError } = await supabase.storage
        .from("incoming")
        .uploadToSignedUrl(prepared.data.path, prepared.data.token, file, {
          contentType: file.type,
        });
      if (uploadError) {
        setError("Upload failed. Check your connection and try again.");
        return false;
      }
      const result = await finalize(prepared.data.path);
      if (!result.ok) {
        setError(result.message);
        return false;
      }
      return true;
    } catch {
      setError("Upload failed. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { upload, busy, error, setError };
}
