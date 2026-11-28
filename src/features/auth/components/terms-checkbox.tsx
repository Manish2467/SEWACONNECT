"use client";

import Link from "next/link";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";

export function TermsCheckbox<T extends FieldValues>({ control }: { control: Control<T> }) {
  return (
    <Controller
      control={control}
      name={"acceptTerms" as Path<T>}
      render={({ field, fieldState }) => (
        <Field orientation="horizontal" data-invalid={fieldState.invalid ? "true" : undefined}>
          <Checkbox
            id="acceptTerms"
            checked={field.value === true}
            onCheckedChange={(checked) => field.onChange(checked === true)}
            aria-invalid={fieldState.invalid || undefined}
          />
          <div className="space-y-1">
            <FieldLabel htmlFor="acceptTerms" className="font-normal">
              <span>
                I agree to the{" "}
                <Link
                  href="/terms-and-conditions"
                  className="font-medium text-primary hover:underline"
                  target="_blank"
                >
                  Terms and Conditions
                </Link>{" "}
                and{" "}
                <Link
                  href="/privacy-policy"
                  className="font-medium text-primary hover:underline"
                  target="_blank"
                >
                  Privacy Policy
                </Link>
                .
              </span>
            </FieldLabel>
            {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
          </div>
        </Field>
      )}
    />
  );
}
