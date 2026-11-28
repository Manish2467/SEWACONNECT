"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { LocationFields } from "@/components/forms/location-fields";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/features/auth/components/submit-button";
import { useActionForm } from "@/features/auth/components/use-action-form";
import type { ChecklistItem } from "@/lib/domain/provider-completion";
import type { CredentialType } from "@/lib/domain/status";
import {
  ID_DOCUMENT_LABELS,
  ID_DOCUMENT_TYPES,
  verificationDetailsSchema,
  type VerificationDetailsInput,
} from "@/lib/validation/provider";
import type { DistrictOption, ProvinceOption } from "@/server/data/locations";
import type { WorkspaceDocument } from "@/server/data/provider-workspace";
import {
  finalizeVerificationDocumentAction,
  removeVerificationDocumentAction,
  saveVerificationDetailsAction,
  submitVerificationAction,
} from "../actions";
import { useDirectUpload } from "./use-direct-upload";

export function PrivacyNote() {
  return (
    <p className="flex gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
      <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      Documents are stored privately and seen only by authorised SewaConnect reviewers. Every view
      is logged. They are never shown on your public profile, and identity images are deleted 90
      days after a decision.
    </p>
  );
}

export function VerificationDetailsForm({
  defaults,
  provinces,
  districts,
  disabled,
  locationContext,
  onSaved,
  submitLabel = "Save details",
}: {
  defaults: Partial<VerificationDetailsInput>;
  locationContext: { provinceId: number; districtId: number } | null;
  provinces: ProvinceOption[];
  districts: DistrictOption[];
  disabled: boolean;
  onSaved?: () => void;
  submitLabel?: string;
}) {
  const router = useRouter();
  const form = useForm<VerificationDetailsInput>({
    resolver: zodResolver(verificationDetailsSchema),
    defaultValues: {
      idDocumentType: defaults.idDocumentType,
      idNumberLast4: defaults.idNumberLast4 ?? "",
      addressLocalLevelId: defaults.addressLocalLevelId,
      addressWard: defaults.addressWard ?? ("" as unknown as number),
      addressTole: defaults.addressTole ?? "",
      qualificationsSummary: defaults.qualificationsSummary ?? "",
      referencesSummary: defaults.referencesSummary ?? "",
    },
  });
  const { onSubmit, pending, formError } = useActionForm(
    form,
    saveVerificationDetailsAction,
    () => {
      toast.success("Details saved");
      router.refresh();
      onSaved?.();
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <fieldset disabled={disabled} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="idDocumentType"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid ? "true" : undefined}>
                <FieldLabel htmlFor="idDocumentType">Identity document</FieldLabel>
                <Select
                  value={field.value ?? ""}
                  onValueChange={field.onChange}
                  disabled={disabled}
                >
                  <SelectTrigger
                    id="idDocumentType"
                    className="w-full"
                    aria-invalid={fieldState.invalid || undefined}
                  >
                    <SelectValue placeholder="Choose a document" />
                  </SelectTrigger>
                  <SelectContent>
                    {ID_DOCUMENT_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {ID_DOCUMENT_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
              </Field>
            )}
          />
          <TextField
            control={form.control}
            name="idNumberLast4"
            label="Last 4 characters of document number"
            maxLength={4}
            description="We store only these four characters, for reference."
          />
        </div>
        <Controller
          control={form.control}
          name="addressLocalLevelId"
          render={({ field, fieldState }) => (
            <LocationFields
              provinces={provinces}
              districts={districts}
              value={field.value as number | undefined}
              onChange={field.onChange}
              error={fieldState.error?.message}
              label="Municipality (home address)"
              disabled={disabled}
              initial={locationContext}
            />
          )}
        />
        <div className="grid gap-5 sm:grid-cols-[8rem_1fr]">
          <TextField control={form.control} name="addressWard" label="Ward" inputMode="numeric" />
          <TextField control={form.control} name="addressTole" label="Tole / street (optional)" />
        </div>
      </fieldset>
      {!disabled && <SubmitButton pending={pending}>{submitLabel}</SubmitButton>}
    </form>
  );
}

const DOC_TYPE_LABELS: Record<CredentialType, string> = {
  IDENTITY: "Identity document",
  QUALIFICATION: "Certificate or qualification",
  ADDRESS: "Proof of address",
  REFERENCE: "Reference letter",
  OTHER: "Other supporting document",
};

export function DocumentManager({
  documents,
  editable,
}: {
  documents: WorkspaceDocument[];
  editable: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<CredentialType>("IDENTITY");
  const { upload, busy, error } = useDirectUpload("verificationDocument");
  const [removing, startRemoving] = useTransition();

  return (
    <div className="space-y-4">
      {documents.length > 0 ? (
        <ul className="divide-y rounded-xl border bg-card">
          {documents.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 p-3">
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{DOC_TYPE_LABELS[d.credentialType]}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {d.originalFilename || "Uploaded file"} ·{" "}
                    {(d.sizeBytes / 1024 / 1024).toFixed(1)} MB
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  asChild
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`View ${DOC_TYPE_LABELS[d.credentialType]}`}
                >
                  <a
                    href={`/api/files/verification-documents/${d.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink />
                  </a>
                </Button>
                {editable && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={removing}
                    aria-label={`Remove ${DOC_TYPE_LABELS[d.credentialType]}`}
                    onClick={() =>
                      startRemoving(async () => {
                        const r = await removeVerificationDocumentAction(d.id);
                        if (r.ok) router.refresh();
                        else toast.error(r.message);
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>
      )}

      {editable && (
        <div className="flex flex-col gap-3 rounded-xl border border-dashed p-4 sm:flex-row sm:items-end">
          <Field className="sm:max-w-xs">
            <FieldLabel htmlFor="doc-type">Document type</FieldLabel>
            <Select value={type} onValueChange={(v) => setType(v as CredentialType)}>
              <SelectTrigger id="doc-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(DOC_TYPE_LABELS) as CredentialType[]).map((t) => (
                  <SelectItem key={t} value={t}>
                    {DOC_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Button
            type="button"
            variant="outline"
            disabled={busy || documents.length >= 8}
            onClick={() => input.current?.click()}
          >
            {busy ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Upload aria-hidden="true" />
            )}
            {busy ? "Checking file…" : "Upload file"}
          </Button>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="sr-only"
            aria-label="Upload verification document"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const ok = await upload(file, (path) =>
                finalizeVerificationDocumentAction({
                  incomingPath: path,
                  credentialType: type,
                  originalFilename: file.name,
                }),
              );
              if (ok) {
                toast.success("Document uploaded");
                router.refresh();
              }
            }}
          />
        </div>
      )}
      {editable && (
        <p className="text-xs text-muted-foreground">
          JPG, PNG, WEBP or PDF up to 10 MB, maximum 8 files. Upload both sides of your identity
          document if it has two.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function Checklist({ items }: { items: ChecklistItem[] }) {
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li
          key={i.id}
          className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2.5 text-sm"
        >
          <span className="flex items-center gap-2">
            {i.done ? (
              <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
            ) : (
              <Circle className="size-4 text-muted-foreground" aria-hidden="true" />
            )}
            <span className={i.done ? "" : "font-medium"}>{i.label}</span>
            <span className="sr-only">{i.done ? "(done)" : "(to do)"}</span>
            {!i.requiredForSubmit && (
              <span className="text-xs text-muted-foreground">
                (needed before customers can book)
              </span>
            )}
          </span>
          {!i.done && (
            <Link href={i.href} className="shrink-0 font-medium text-primary hover:underline">
              Complete
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Final step: submit (or resubmit with a reply after an information request). */
export function SubmitVerificationPanel({
  canSubmit,
  infoRequest,
}: {
  canSubmit: boolean;
  infoRequest: string | null;
}) {
  const router = useRouter();
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-4">
      <FormAlert message={error} />
      {infoRequest && (
        <>
          <div className="rounded-lg bg-warning-subtle p-3 text-sm">
            <p className="font-medium text-warning-foreground">Our reviewer asked:</p>
            <p className="mt-1 whitespace-pre-line text-foreground">{infoRequest}</p>
          </div>
          <Field>
            <FieldLabel htmlFor="response">Your reply</FieldLabel>
            <Textarea
              id="response"
              rows={3}
              maxLength={2000}
              value={response}
              onChange={(e) => setResponse(e.target.value)}
            />
          </Field>
        </>
      )}
      <p className="text-sm text-muted-foreground">
        By submitting, you confirm the information and documents are genuine and belong to you. Our
        team reviews applications manually; we&apos;ll notify you of the outcome.
      </p>
      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={!canSubmit || pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const r = await submitVerificationAction(response);
            if (!r.ok) {
              setError(r.message);
              return;
            }
            toast.success("Application submitted for review");
            router.push("/provider/verification");
            router.refresh();
          })
        }
      >
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        {infoRequest ? "Send reply and resubmit" : "Submit for verification"}
      </Button>
      {!canSubmit && (
        <p className="text-sm text-muted-foreground">
          Complete the required items above to submit.
        </p>
      )}
    </div>
  );
}
