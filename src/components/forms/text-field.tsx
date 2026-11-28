"use client";

import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type TextFieldProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  type?: "text" | "email" | "password" | "tel" | "number";
  autoComplete?: string;
  placeholder?: string;
  description?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  maxLength?: number;
};

/** Labelled input bound to react-hook-form, with accessible error wiring. */
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  ...inputProps
}: TextFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid ? "true" : undefined}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Input
            id={name}
            {...inputProps}
            {...field}
            value={field.value ?? ""}
            aria-invalid={fieldState.invalid || undefined}
            aria-describedby={fieldState.error ? `${name}-error` : undefined}
          />
          {description && !fieldState.error && <FieldDescription>{description}</FieldDescription>}
          {fieldState.error && (
            <FieldError id={`${name}-error`}>{fieldState.error.message}</FieldError>
          )}
        </Field>
      )}
    />
  );
}
