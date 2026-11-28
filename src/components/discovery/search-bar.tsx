import { MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Plain GET form to /search: works without JavaScript and produces a shareable
 * URL. Used on the homepage hero and the search page.
 */
export function SearchBar({
  q,
  location,
  category,
  className,
  size = "default",
}: {
  q?: string;
  location?: string;
  category?: string;
  className?: string;
  size?: "default" | "lg";
}) {
  const h = size === "lg" ? "h-12" : "h-11";
  return (
    <form
      action="/search"
      method="get"
      role="search"
      className={cn(
        "grid gap-2 rounded-2xl bg-background p-2 shadow-sm ring-1 ring-border sm:grid-cols-[1.3fr_1fr_auto]",
        className,
      )}
    >
      {category && <input type="hidden" name="category" value={category} />}
      <div className="relative">
        <Label htmlFor="search-q" className="sr-only">
          What do you need?
        </Label>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id="search-q"
          name="q"
          defaultValue={q}
          placeholder="Electrician, plumber, cleaning…"
          className={cn(h, "border-0 pl-9 shadow-none focus-visible:ring-0 md:text-base")}
          autoComplete="off"
          maxLength={100}
        />
      </div>
      <div className="relative sm:border-l">
        <Label htmlFor="search-location" className="sr-only">
          Where?
        </Label>
        <MapPin
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id="search-location"
          name="location"
          defaultValue={location}
          placeholder="District or municipality"
          className={cn(h, "border-0 pl-9 shadow-none focus-visible:ring-0 md:text-base")}
          autoComplete="off"
          maxLength={100}
        />
      </div>
      <Button type="submit" size="lg" className={cn(h, "px-6")}>
        Search
      </Button>
    </form>
  );
}
