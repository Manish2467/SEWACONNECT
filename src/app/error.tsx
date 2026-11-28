"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";

/**
 * Route-level error boundary. Shows a safe message and the error digest
 * (a server-generated id that maps to the full server log entry); never the
 * raw error message.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("states");
  const tCommon = useTranslations("common");

  useEffect(() => {
    // Sentry capture is wired in Phase 9; avoid logging details to the browser console.
  }, [error]);

  return (
    <div className="container-page py-16">
      <ErrorState
        title={t("errorTitle")}
        description={t("errorBody")}
        reference={error.digest}
        referenceLabel={error.digest ? t("reference", { id: error.digest }) : undefined}
        action={<Button onClick={reset}>{tCommon("retry")}</Button>}
      />
    </div>
  );
}
