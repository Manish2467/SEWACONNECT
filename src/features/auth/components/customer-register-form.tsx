"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { FormAlert } from "@/components/forms/form-alert";
import { LocationFields } from "@/components/forms/location-fields";
import { TextField } from "@/components/forms/text-field";
import { customerSignUpSchema, type CustomerSignUpInput } from "@/lib/validation/auth";
import type { DistrictOption, ProvinceOption } from "@/server/data/locations";
import { signUpCustomerAction } from "../actions";
import { SubmitButton } from "./submit-button";
import { TermsCheckbox } from "./terms-checkbox";
import { useActionForm } from "./use-action-form";

export function CustomerRegisterForm({
  provinces,
  districts,
}: {
  provinces: ProvinceOption[];
  districts: DistrictOption[];
}) {
  const form = useForm<CustomerSignUpInput>({
    resolver: zodResolver(customerSignUpSchema),
    defaultValues: { fullName: "", email: "", phone: "", password: "", confirmPassword: "" },
  });
  const { onSubmit, pending, formError } = useActionForm(form, signUpCustomerAction);

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <TextField control={form.control} name="fullName" label="Full name" autoComplete="name" />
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
      <SubmitButton pending={pending}>Create account</SubmitButton>
    </form>
  );
}
