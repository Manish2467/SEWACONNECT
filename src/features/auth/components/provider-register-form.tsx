"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { FormAlert } from "@/components/forms/form-alert";
import { LocationFields } from "@/components/forms/location-fields";
import { TextField } from "@/components/forms/text-field";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { providerSignUpSchema, type ProviderSignUpInput } from "@/lib/validation/auth";
import type { CategoryOption } from "@/server/data/categories";
import type { DistrictOption, ProvinceOption } from "@/server/data/locations";
import { signUpProviderAction } from "../actions";
import { SubmitButton } from "./submit-button";
import { TermsCheckbox } from "./terms-checkbox";
import { useActionForm } from "./use-action-form";

type Props = {
  provinces: ProvinceOption[];
  districts: DistrictOption[];
  categories: CategoryOption[];
};

export function ProviderRegisterForm({ provinces, districts, categories }: Props) {
  const form = useForm<ProviderSignUpInput>({
    resolver: zodResolver(providerSignUpSchema),
    defaultValues: {
      fullName: "",
      businessName: "",
      email: "",
      phone: "",
      primaryCategorySlug: "",
      yearsExperience: "" as unknown as number,
      password: "",
      confirmPassword: "",
    },
  });
  const { onSubmit, pending, formError } = useActionForm(form, signUpProviderAction);

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          control={form.control}
          name="fullName"
          label="Full name"
          autoComplete="name"
          description="As it appears on your identity document."
        />
        <TextField
          control={form.control}
          name="businessName"
          label="Business or professional name (optional)"
          autoComplete="organization"
          description="Shown publicly. Defaults to your name."
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          control={form.control}
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
        />
        <TextField
          control={form.control}
          name="phone"
          label="Mobile number"
          type="tel"
          autoComplete="tel"
          placeholder="98XXXXXXXX"
          inputMode="tel"
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="primaryCategorySlug"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid ? "true" : undefined}>
              <FieldLabel htmlFor="primaryCategorySlug">Main service</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="primaryCategorySlug"
                  className="w-full"
                  aria-invalid={fieldState.invalid || undefined}
                >
                  <SelectValue placeholder="Select a service" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.slug}>
                      {c.name}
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
          name="yearsExperience"
          label="Years of experience"
          type="number"
          inputMode="numeric"
        />
      </div>
      <Controller
        control={form.control}
        name="localLevelId"
        render={({ field, fieldState }) => (
          <LocationFields
            provinces={provinces}
            districts={districts}
            value={field.value as number | undefined}
            onChange={field.onChange}
            error={fieldState.error?.message}
            label="Base municipality"
          />
        )}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          control={form.control}
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          description="At least 10 characters, with a letter and a number."
        />
        <TextField
          control={form.control}
          name="confirmPassword"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
        />
      </div>
      <TermsCheckbox control={form.control} />
      <SubmitButton pending={pending}>Create provider account</SubmitButton>
    </form>
  );
}
