import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Rating summary. Shows "No reviews yet" rather than a made-up score. */
export function RatingSummary({
  avg,
  count,
  className,
}: {
  avg: number | null;
  count: number;
  className?: string;
}) {
  if (!count || avg == null) {
    return <span className={cn("text-sm text-muted-foreground", className)}>No reviews yet</span>;
  }
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm", className)}>
      <Star className="size-4 fill-warning text-warning" aria-hidden="true" />
      <span className="font-semibold">{avg.toFixed(1)}</span>
      <span className="text-muted-foreground">
        ({count} {count === 1 ? "review" : "reviews"})
      </span>
      <span className="sr-only">
        Rated {avg.toFixed(1)} out of 5 from {count} {count === 1 ? "review" : "reviews"}
      </span>
    </span>
  );
}

export function StarRow({ rating, className }: { rating: number; className?: string }) {
  return (
    <span
      className={cn("inline-flex gap-0.5", className)}
      role="img"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn("size-4", i <= rating ? "fill-warning text-warning" : "text-border")}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}
