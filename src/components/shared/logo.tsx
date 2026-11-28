import Link from "next/link";
import { cn } from "@/lib/utils";
import { siteConfig } from "@/config/site";

/** Original SewaConnect mark: two linked rounded nodes, representing a connection. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
      fill="none"
    >
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <circle cx="11.5" cy="12" r="4" className="fill-primary-foreground" />
      <circle cx="20.5" cy="20" r="4" className="fill-primary-foreground" opacity="0.72" />
      <path
        d="M14.3 14.8 17.7 17.2"
        className="stroke-primary-foreground"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({
  href = "/",
  className,
  showWordmark = true,
}: {
  href?: string;
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 rounded-md font-semibold tracking-tight text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        className,
      )}
      aria-label={`${siteConfig.name} home`}
    >
      <LogoMark />
      {showWordmark && (
        <span className="text-[1.05rem]">
          Sewa<span className="text-primary">Connect</span>
        </span>
      )}
    </Link>
  );
}
