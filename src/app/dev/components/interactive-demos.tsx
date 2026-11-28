"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FileDropzone } from "@/components/shared/file-dropzone";
import { UPLOAD_RULES } from "@/lib/validation/files";

export function ToastDemo() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => toast.success("Booking request sent")}>
        Success toast
      </Button>
      <Button variant="outline" onClick={() => toast.error("That time is no longer available")}>
        Error toast
      </Button>
      <Button variant="outline" onClick={() => toast.warning("Your session will expire soon")}>
        Warning toast
      </Button>
    </div>
  );
}

export function ConfirmDemo() {
  return (
    <ConfirmDialog
      trigger={<Button variant="destructive">Suspend account</Button>}
      title="Suspend this account?"
      description="The user will be signed out and blocked from protected actions until reactivated."
      confirmLabel="Suspend"
      cancelLabel="Cancel"
      destructive
      reason={{
        label: "Reason (recorded in the audit log)",
        minLength: 10,
        hint: "At least 10 characters.",
      }}
      onConfirm={async () => {
        await new Promise((r) => setTimeout(r, 600));
        toast.success("Demo only: no account was changed");
      }}
    />
  );
}

export function DropzoneDemo() {
  const [files, setFiles] = useState<File[]>([]);
  return (
    <FileDropzone
      label="Upload photos"
      rule={UPLOAD_RULES.bookingPhotos}
      files={files}
      onFilesChange={setFiles}
    />
  );
}
