"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
import { addDays, dayOfWeek, nepalToday } from "@/lib/datetime";
import { DAY_NAMES, formatPrice, formatTime } from "@/lib/format";
import {
  bookingRequestSchema,
  DURATIONS,
  MAX_ADVANCE_DAYS,
  START_TIMES,
  type BookingRequestInput,
} from "@/lib/validation/booking";
import type { PublicProviderProfile } from "@/server/data/providers";
import { createBookingRequestAction } from "../actions";

type Props = {
  provider: Pick<
    PublicProviderProfile,
    "publicName" | "services" | "serviceAreas" | "availability"
  >;
  defaults: { contactPhone: string; localLevelId?: number };
};

export function BookingRequestForm({ provider, defaults }: Props) {
  const form = useForm<BookingRequestInput>({
    resolver: zodResolver(bookingRequestSchema),
    defaultValues: {
      providerServiceId: provider.services.length === 1 ? provider.services[0]!.id : "",
      description: "",
      problemDetails: "",
      localLevelId: provider.serviceAreas.some((a) => a.id === defaults.localLevelId)
        ? defaults.localLevelId
        : provider.serviceAreas.length === 1
          ? provider.serviceAreas[0]!.id
          : undefined,
      ward: "",
      addressLine: "",
      landmark: "",
      date: "",
      startTime: "",
      durationHours: 1,
      contactPhone: defaults.contactPhone,
      specialInstructions: "",
    },
  });
  const { onSubmit, pending, formError } = useActionForm(form, createBookingRequestAction);
  const date = useWatch({ control: form.control, name: "date" });
  const windows = date ? provider.availability.filter((a) => a.dayOfWeek === dayOfWeek(date)) : [];
  const today = nepalToday();

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      <div className="flex gap-3 rounded-lg bg-primary-subtle p-4 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          This sends a <strong>request</strong>, not a confirmed appointment. {provider.publicName}{" "}
          will accept, decline or suggest another time, and you&apos;ll be notified.
        </p>
      </div>
      <FormAlert message={formError} />

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold">What do you need?</legend>
        <Controller
          control={form.control}
          name="providerServiceId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid ? "true" : undefined}>
              <FieldLabel htmlFor="providerServiceId">Service</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="providerServiceId"
                  className="w-full"
                  aria-invalid={fieldState.invalid || undefined}
                >
                  <SelectValue placeholder="Choose a service" />
                </SelectTrigger>
                <SelectContent>
                  {provider.services.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.title} · {formatPrice(s.pricingType, s.priceAmount, s.priceUnit)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
            </Field>
          )}
        />
        <TextAreaField
          control={form.control}
          name="description"
          label="Describe the job"
          rows={3}
          placeholder="e.g. Two light switches in the kitchen stopped working."
        />
        <TextAreaField
          control={form.control}
          name="problemDetails"
          label="Problem details (optional)"
          rows={2}
          placeholder="When did it start? Anything already tried?"
        />
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold">Where?</legend>
        <Controller
          control={form.control}
          name="localLevelId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid ? "true" : undefined}>
              <FieldLabel htmlFor="localLevelId">Municipality</FieldLabel>
              <Select
                value={field.value ? String(field.value) : ""}
                onValueChange={(v) => field.onChange(Number(v))}
              >
                <SelectTrigger
                  id="localLevelId"
                  className="w-full"
                  aria-invalid={fieldState.invalid || undefined}
                >
                  <SelectValue placeholder="Choose a location" />
                </SelectTrigger>
                <SelectContent>
                  {provider.serviceAreas.map((a) => (
                    <SelectItem key={a.id} value={String(a.id)}>
                      {a.name} ({a.district})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>Only areas this professional serves are listed.</FieldDescription>
              {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
            </Field>
          )}
        />
        <div className="grid gap-5 sm:grid-cols-[8rem_1fr]">
          <TextField
            control={form.control}
            name="ward"
            label="Ward (optional)"
            inputMode="numeric"
          />
          <TextField
            control={form.control}
            name="addressLine"
            label="Street / tole"
            autoComplete="street-address"
          />
        </div>
        <TextField control={form.control} name="landmark" label="Landmark (optional)" />
        <p className="text-xs text-muted-foreground">
          Your exact address and phone number are shared with the professional only after they
          accept the request.
        </p>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold">When?</legend>
        <div className="grid gap-5 sm:grid-cols-3">
          <Controller
            control={form.control}
            name="date"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid ? "true" : undefined}>
                <FieldLabel htmlFor="date">Preferred date</FieldLabel>
                <Input
                  id="date"
                  type="date"
                  min={today}
                  max={addDays(today, MAX_ADVANCE_DAYS)}
                  {...field}
                  aria-invalid={fieldState.invalid || undefined}
                />
                {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
              </Field>
            )}
          />
          <SelectField
            control={form.control}
            name="startTime"
            label="Start time"
            options={START_TIMES.map((t) => ({ value: t, label: formatTime(t) }))}
          />
          <SelectField
            control={form.control}
            name="durationHours"
            label="Time needed"
            options={DURATIONS.map((d) => ({
              value: String(d),
              label: `${d} ${d === 1 ? "hour" : "hours"}`,
            }))}
          />
        </div>
        {date && (
          <p
            className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground"
            aria-live="polite"
          >
            {windows.length === 0
              ? `${provider.publicName} doesn't work on ${DAY_NAMES[dayOfWeek(date)]}s. Choose another day.`
              : `Working hours on ${DAY_NAMES[dayOfWeek(date)]}: ${windows
                  .map((w) => `${formatTime(w.start)}–${formatTime(w.end)}`)
                  .join(", ")} (Nepal time).`}
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold">Contact</legend>
        <TextField
          control={form.control}
          name="contactPhone"
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
        />
        <TextAreaField
          control={form.control}
          name="specialInstructions"
          label="Special instructions (optional)"
          rows={2}
          placeholder="e.g. Call before arriving; the gate is on the left."
        />
      </fieldset>

      <SubmitButton pending={pending}>Send booking request</SubmitButton>
    </form>
  );
}

function TextAreaField({
  control,
  name,
  label,
  rows,
  placeholder,
}: {
  control: ReturnType<typeof useForm<BookingRequestInput>>["control"];
  name: "description" | "problemDetails" | "specialInstructions";
  label: string;
  rows: number;
  placeholder?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid ? "true" : undefined}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Textarea
            id={name}
            rows={rows}
            placeholder={placeholder}
            maxLength={2000}
            {...field}
            value={field.value ?? ""}
            aria-invalid={fieldState.invalid || undefined}
          />
          {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
        </Field>
      )}
    />
  );
}

function SelectField({
  control,
  name,
  label,
  options,
}: {
  control: ReturnType<typeof useForm<BookingRequestInput>>["control"];
  name: "startTime" | "durationHours";
  label: string;
  options: { value: string; label: string }[];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid ? "true" : undefined}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Select value={field.value ? String(field.value) : ""} onValueChange={field.onChange}>
            <SelectTrigger
              id={name}
              className="w-full"
              aria-invalid={fieldState.invalid || undefined}
            >
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
        </Field>
      )}
    />
  );
}
