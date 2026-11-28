"use client";

import { useState, useTransition } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import type { ActionResult } from "../action-result";

/**
 * Submits a react-hook-form form to a server action and maps field errors
 * back onto the form. Redirects thrown by the action propagate normally.
 */
export function useActionForm<T extends FieldValues, R>(
  form: UseFormReturn<T>,
  action: (values: T) => Promise<ActionResult<R>>,
  onSuccess?: (result: ActionResult<R> & { ok: true }) => void,
) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await action(values);
      if (!result) return;
      if (!result.ok) {
        setFormError(result.message);
        for (const [field, messages] of Object.entries(result.fields ?? {})) {
          form.setError(field as Path<T>, { message: messages[0] });
        }
        return;
      }
      onSuccess?.(result);
    });
  });

  return { onSubmit, pending, formError };
}
