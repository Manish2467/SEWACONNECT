"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/features/auth/components/submit-button";
import { useActionForm } from "@/features/auth/components/use-action-form";
import { contactFormSchema, type ContactInput } from "@/lib/validation/contact";
import { submitContactAction } from "../actions";

export function ContactForm() {
  const [sent, setSent] = useState(false);
  const form = useForm<ContactInput>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: { name: "", email: "", subject: "", message: "", website: "" },
  });
  const { onSubmit, pending, formError } = useActionForm(form, submitContactAction, () => {
    setSent(true);
    form.reset();
  });

  if (sent) {
    return (
      <FormAlert
        tone="success"
        message="Thanks, your message has been sent. We'll reply by email."
      />
    );
  }
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField control={form.control} name="name" label="Your name" autoComplete="name" />
        <TextField
          control={form.control}
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
        />
      </div>
      <TextField control={form.control} name="subject" label="Subject" />
      <Controller
        control={form.control}
        name="message"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid ? "true" : undefined}>
            <FieldLabel htmlFor="message">Message</FieldLabel>
            <Textarea
              id="message"
              rows={6}
              maxLength={4000}
              {...field}
              aria-invalid={fieldState.invalid || undefined}
            />
            {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
          </Field>
        )}
      />
      {/* Honeypot: visually hidden and skipped by keyboard and assistive tech. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" tabIndex={-1} autoComplete="off" {...form.register("website")} />
      </div>
      <SubmitButton pending={pending}>Send message</SubmitButton>
    </form>
  );
}
