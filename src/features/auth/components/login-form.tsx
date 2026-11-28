"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { signInSchema, type SignInInput } from "@/lib/validation/auth";
import { signInAction } from "../actions";
import { SubmitButton } from "./submit-button";
import { navigateWithFullReload } from "./full-reload";
import { useActionForm } from "./use-action-form";

const LINK_ERRORS: Record<string, string> = {
  link_invalid: "That link is invalid or has expired. Please request a new one.",
};

export function LoginForm({ defaultNext }: { defaultNext?: string }) {
  const params = useSearchParams();
  const form = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "", next: params.get("next") ?? defaultNext ?? "" },
  });
  const { onSubmit, pending, formError } = useActionForm(
    form,
    signInAction,
    navigateWithFullReload,
  );
  const linkError = LINK_ERRORS[params.get("error") ?? ""];

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError ?? linkError} />
      <TextField
        control={form.control}
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
      />
      <div className="space-y-2">
        <TextField
          control={form.control}
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
        />
        <div className="text-right">
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
      </div>
      <SubmitButton pending={pending}>Log in</SubmitButton>
    </form>
  );
}
