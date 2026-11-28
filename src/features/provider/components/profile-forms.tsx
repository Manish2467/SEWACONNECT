"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Camera, Loader2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/features/auth/components/submit-button";
import { useActionForm } from "@/features/auth/components/use-action-form";
import { initials } from "@/lib/format";
import { publicMediaUrl } from "@/lib/storage";
import {
  LANGUAGE_OPTIONS,
  personalInfoSchema,
  professionalInfoSchema,
  type PersonalInfoInput,
  type ProfessionalInfoInput,
} from "@/lib/validation/provider";
import {
  finalizeProviderPhotoAction,
  savePersonalInfoAction,
  saveProfessionalInfoAction,
} from "../actions";
import { useDirectUpload } from "./use-direct-upload";

type SavedProps = { onSaved?: () => void; submitLabel?: string };

export function PersonalInfoForm({
  defaults,
  identityVerified,
  onSaved,
  submitLabel = "Save",
}: SavedProps & { defaults: { fullName: string; phone: string }; identityVerified: boolean }) {
  const router = useRouter();
  const form = useForm<PersonalInfoInput>({
    resolver: zodResolver(personalInfoSchema),
    defaultValues: defaults,
  });
  const { onSubmit, pending, formError } = useActionForm(form, savePersonalInfoAction, () => {
    toast.success("Personal details saved");
    router.refresh();
    onSaved?.();
  });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <TextField
        control={form.control}
        name="fullName"
        label="Legal full name"
        autoComplete="name"
        description={
          identityVerified
            ? "Changing your legal name removes your identity badge and hides your profile until you are verified again."
            : "As it appears on your identity document. Not shown publicly."
        }
      />
      <TextField
        control={form.control}
        name="phone"
        label="Mobile number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        description="Shared with a customer only after you accept their booking."
      />
      <SubmitButton pending={pending}>{submitLabel}</SubmitButton>
    </form>
  );
}

export function ProfessionalInfoForm({
  defaults,
  onSaved,
  submitLabel = "Save",
}: SavedProps & { defaults: ProfessionalInfoInput }) {
  const router = useRouter();
  const form = useForm<ProfessionalInfoInput>({
    resolver: zodResolver(professionalInfoSchema),
    defaultValues: defaults,
  });
  const { onSubmit, pending, formError } = useActionForm(form, saveProfessionalInfoAction, () => {
    toast.success("Profile saved");
    router.refresh();
    onSaved?.();
  });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          control={form.control}
          name="publicName"
          label="Public name"
          description="Shown on your profile and in search."
        />
        <TextField control={form.control} name="businessName" label="Business name (optional)" />
      </div>
      <TextField
        control={form.control}
        name="headline"
        label="Headline"
        maxLength={120}
        placeholder="e.g. Licensed electrician for homes and small offices"
      />
      <Controller
        control={form.control}
        name="bio"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid ? "true" : undefined}>
            <FieldLabel htmlFor="bio">About your work</FieldLabel>
            <Textarea
              id="bio"
              rows={5}
              maxLength={2000}
              {...field}
              aria-invalid={fieldState.invalid || undefined}
            />
            <FieldDescription>
              What you do, how you work and what customers can expect.
            </FieldDescription>
            {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
          </Field>
        )}
      />
      <div className="max-w-40">
        <TextField
          control={form.control}
          name="yearsExperience"
          label="Years of experience"
          type="number"
          inputMode="numeric"
        />
      </div>
      <Controller
        control={form.control}
        name="languages"
        render={({ field, fieldState }) => (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Languages you speak</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {LANGUAGE_OPTIONS.map((lang) => {
                const checked = (field.value ?? []).includes(lang);
                return (
                  <label key={lang} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(c) =>
                        field.onChange(
                          c
                            ? [...(field.value ?? []), lang]
                            : (field.value ?? []).filter((l) => l !== lang),
                        )
                      }
                    />
                    {lang}
                  </label>
                );
              })}
            </div>
            {fieldState.error && (
              <p className="mt-2 text-sm text-destructive">{fieldState.error.message}</p>
            )}
          </fieldset>
        )}
      />
      <SubmitButton pending={pending}>{submitLabel}</SubmitButton>
    </form>
  );
}

/** Profile photo: validated and re-encoded on the server before it is published. */
export function PhotoUploader({ name, photoPath }: { name: string; photoPath: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const { upload, busy, error } = useDirectUpload("providerPhoto");
  const url = publicMediaUrl(photoPath);

  return (
    <div className="flex items-center gap-5">
      <div className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-subtle text-2xl font-semibold text-primary ring-1 ring-border">
        {url ? (
          <Image src={url} alt="Your profile photo" fill sizes="96px" className="object-cover" />
        ) : (
          initials(name)
        )}
      </div>
      <div className="space-y-2">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Camera aria-hidden="true" />
          )}
          {url ? "Change photo" : "Upload photo"}
        </Button>
        <p className="text-xs text-muted-foreground">
          A clear photo of your face. JPG, PNG or WEBP up to 8 MB.
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="Upload profile photo"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (await upload(file, finalizeProviderPhotoAction)) {
              toast.success("Photo updated");
              router.refresh();
            }
          }}
        />
      </div>
    </div>
  );
}
