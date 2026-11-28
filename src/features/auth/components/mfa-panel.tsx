"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import { startTotpEnrolmentAction, verifyTotpAction, type TotpEnrolment } from "../actions";
import { SubmitButton } from "./submit-button";
import { navigateWithFullReload } from "./full-reload";
import { useActionForm } from "./use-action-form";

const codeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, { error: "Enter the 6-digit code." }),
});

function CodeForm({ factorId, label }: { factorId: string; label: string }) {
  const form = useForm<z.input<typeof codeSchema>>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: "" },
  });
  const { onSubmit, pending, formError } = useActionForm(
    form,
    (v) => verifyTotpAction({ factorId, code: v.code }),
    navigateWithFullReload,
  );
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <TextField
        control={form.control}
        name="code"
        label={label}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
      />
      <SubmitButton pending={pending}>Verify</SubmitButton>
    </form>
  );
}

/** Staff MFA: verify an existing authenticator, or enrol one (decision D-2). */
export function MfaPanel({ verifiedFactorId }: { verifiedFactorId: string | null }) {
  const [enrolment, setEnrolment] = useState<TotpEnrolment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (verifiedFactorId) {
    return <CodeForm factorId={verifiedFactorId} label="Authentication code" />;
  }

  if (!enrolment) {
    return (
      <div className="space-y-4">
        <FormAlert message={error} />
        <p className="text-sm text-muted-foreground">
          Staff accounts must use an authenticator app (such as Google Authenticator, Microsoft
          Authenticator or 1Password) to open the admin panel.
        </p>
        <Button
          size="lg"
          className="w-full"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await startTotpEnrolmentAction();
              if (result.ok) setEnrolment(result.data);
              else setError(result.message);
            })
          }
        >
          Set up authenticator
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Scan this QR code with your authenticator app.</li>
        <li>Enter the 6-digit code it shows.</li>
      </ol>
      <div className="flex justify-center rounded-xl border bg-white p-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL SVG from Supabase, not an optimisable asset */}
        <img
          src={enrolment.qrCode}
          alt="QR code for your authenticator app"
          width={180}
          height={180}
        />
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">
          Can&apos;t scan? Enter this key manually
        </summary>
        <code className="mt-2 block rounded-md bg-muted px-3 py-2 font-mono text-xs break-all">
          {enrolment.secret}
        </code>
      </details>
      <CodeForm factorId={enrolment.factorId} label="Code from your app" />
    </div>
  );
}
