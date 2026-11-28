import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/domain/status-tone";

export const toneClasses: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground ring-border",
  info: "bg-info-subtle text-info ring-info/20",
  warning: "bg-warning-subtle text-warning-foreground ring-warning/30",
  success: "bg-success-subtle text-success ring-success/20",
  danger: "bg-destructive-subtle text-destructive ring-destructive/20",
  brand: "bg-primary-subtle text-primary ring-primary/20",
};

/**
 * Status pill. Pass an already-translated label and a tone from
 * `@/lib/domain/status-tone` so colours stay consistent everywhere.
 */
export function StatusBadge({
  label,
  tone,
  className,
}: {
  label: string;
  tone: Tone;
  className?: string;
}) {
  return (
    <span
      data-tone={tone}
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        toneClasses[tone],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
}
