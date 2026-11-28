"use client";

import { useId, useRef, useState } from "react";
import { FileText, ImageIcon, UploadCloud, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  formatMimeList,
  validateFiles,
  type FileRejection,
  type FileRule,
} from "@/lib/validation/files";

type FileDropzoneProps = {
  rule: FileRule;
  files: File[];
  onFilesChange: (files: File[]) => void;
  disabled?: boolean;
  className?: string;
  /** Accessible name for the hidden input, e.g. "Upload photos of the problem". */
  label: string;
};

/**
 * Controlled file picker with drag-and-drop. Performs client-side pre-checks
 * only; the server pipeline is authoritative (docs/SECURITY.md §3.7).
 */
export function FileDropzone({
  rule,
  files,
  onFilesChange,
  disabled,
  className,
  label,
}: FileDropzoneProps) {
  const t = useTranslations("upload");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<FileRejection[]>([]);
  const maxMb = Math.round(rule.maxSizeBytes / (1024 * 1024));

  function addFiles(list: FileList | null) {
    if (!list || disabled) return;
    const { accepted, rejected } = validateFiles(Array.from(list), rule, files.length);
    setErrors(rejected);
    if (accepted.length) onFilesChange([...files, ...accepted]);
  }

  function messageFor(rejection: FileRejection): string {
    switch (rejection.code) {
      case "too_large":
        return t("tooLarge", { name: rejection.name, size: maxMb });
      case "bad_type":
        return t("badType", { name: rejection.name });
      case "too_many":
        return t("tooMany", { max: rule.maxFiles });
    }
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition-colors",
          dragging ? "border-primary bg-primary-subtle" : "border-input bg-muted/40",
          disabled && "opacity-60",
        )}
      >
        <UploadCloud className="mb-3 size-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">{t("dropzoneTitle")}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("dropzoneHint", {
            types: formatMimeList(rule.accept),
            size: maxMb,
            max: rule.maxFiles,
          })}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4"
          disabled={disabled || files.length >= rule.maxFiles}
          onClick={() => inputRef.current?.click()}
        >
          {t("browse")}
        </Button>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          className="sr-only"
          aria-label={label}
          accept={rule.accept.join(",")}
          multiple={rule.maxFiles > 1}
          disabled={disabled}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 text-sm text-destructive">
          {errors.map((err, i) => (
            <li key={i}>{messageFor(err)}</li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="flex items-center gap-3 px-3 py-2 text-sm">
              {file.type.startsWith("image/") ? (
                <ImageIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              ) : (
                <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {(file.size / (1024 * 1024)).toFixed(1)} MB
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("remove", { name: file.name })}
                disabled={disabled}
                onClick={() => onFilesChange(files.filter((_, i) => i !== index))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
