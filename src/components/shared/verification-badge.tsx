import { BadgeCheck, ShieldQuestion } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { CredentialType } from "@/lib/domain/status";
import { cn } from "@/lib/utils";

export type VerifiedCredential = {
  type: CredentialType;
  /** ISO timestamp from provider_credentials.verified_at */
  verifiedAt: string;
};

/**
 * Scoped verification badges (master prompt §6.5 and business rule 16).
 *
 * Each badge states exactly which check was performed and when. Render only
 * what the database's `provider_credentials` projection returns, and never
 * derive a badge from a document merely having been uploaded.
 */
export function VerificationBadges({
  credentials,
  size = "default",
  className,
}: {
  credentials: readonly VerifiedCredential[];
  size?: "default" | "sm";
  className?: string;
}) {
  const t = useTranslations("verificationBadge");
  const format = useFormatter();

  if (credentials.length === 0) {
    return (
      <span
        className={cn("inline-flex items-center gap-1 text-xs text-muted-foreground", className)}
      >
        <ShieldQuestion className="size-3.5" aria-hidden="true" />
        {t("notVerified")}
      </span>
    );
  }

  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label={t("listLabel")}>
      {credentials.map((credential) => {
        const date = format.dateTime(new Date(credential.verifiedAt), {
          year: "numeric",
          month: "short",
          day: "numeric",
        });
        return (
          <li key={credential.type}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full bg-primary-subtle font-medium text-primary ring-1 ring-primary/15 ring-inset focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    size === "sm" ? "h-5 px-2 text-[0.7rem]" : "h-6 px-2.5 text-xs",
                  )}
                >
                  <BadgeCheck
                    className={size === "sm" ? "size-3" : "size-3.5"}
                    aria-hidden="true"
                  />
                  {t(credential.type)}
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-64 text-left">
                <p className="font-medium">{t("reviewedOn", { date })}</p>
                <p className="mt-1 opacity-80">{t("disclaimer")}</p>
              </TooltipContent>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}
