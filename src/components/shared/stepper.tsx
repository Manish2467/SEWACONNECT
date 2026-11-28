import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type Step = { id: string; label: string };

/**
 * Progress indicator for multi-step flows (e.g. provider onboarding).
 * `current` is the zero-based index of the active step.
 */
export function Stepper({
  steps,
  current,
  className,
}: {
  steps: readonly Step[];
  current: number;
  className?: string;
}) {
  const total = steps.length;
  const activeLabel = steps[current]?.label;
  return (
    <nav aria-label="Progress" className={className}>
      {/* Compact mobile summary */}
      <div className="mb-3 flex items-center justify-between text-sm sm:hidden">
        <span className="font-medium">{activeLabel}</span>
        <span className="text-muted-foreground">
          {Math.min(current + 1, total)} / {total}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted sm:hidden" aria-hidden="true">
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${((current + 1) / total) * 100}%` }}
        />
      </div>

      <ol className="hidden items-center sm:flex">
        {steps.map((step, index) => {
          const state = index < current ? "complete" : index === current ? "current" : "upcoming";
          return (
            <li key={step.id} className={cn("flex items-center", index < total - 1 && "flex-1")}>
              <div
                className="flex items-center gap-2"
                aria-current={state === "current" ? "step" : undefined}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1",
                    state === "complete" && "bg-primary text-primary-foreground ring-primary",
                    state === "current" && "bg-primary-subtle text-primary ring-primary",
                    state === "upcoming" && "bg-background text-muted-foreground ring-border",
                  )}
                >
                  {state === "complete" ? (
                    <Check className="size-3.5" aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={cn(
                    "text-sm whitespace-nowrap",
                    state === "upcoming" ? "text-muted-foreground" : "font-medium",
                    state !== "current" && "hidden lg:inline",
                  )}
                >
                  {step.label}
                  {state === "complete" && <span className="sr-only"> (completed)</span>}
                </span>
              </div>
              {index < total - 1 && (
                <div
                  className={cn("mx-3 h-px flex-1", index < current ? "bg-primary" : "bg-border")}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
