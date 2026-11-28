import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

type ErrorStateProps = {
  title: string;
  description?: string;
  /** Correlation id shown to the user so support can find the server log entry. */
  reference?: string;
  referenceLabel?: string;
  action?: React.ReactNode;
  className?: string;
};

/** Safe, user-facing error display. Never pass raw error messages or stack traces. */
export function ErrorState({
  title,
  description,
  reference,
  referenceLabel,
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-destructive/20 bg-destructive-subtle px-6 py-12 text-center",
        className,
      )}
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-background ring-1 ring-destructive/20">
        <AlertTriangle className="size-5 text-destructive" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {reference && (
        <p className="mt-3 font-mono text-xs text-muted-foreground">
          {referenceLabel ?? reference}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
