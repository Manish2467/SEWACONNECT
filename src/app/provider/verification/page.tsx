import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Clock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { DocumentManager, PrivacyNote } from "@/features/provider/components/verification";
import { formatNepalDateTime } from "@/lib/datetime";
import { isApplicationEditable } from "@/lib/domain/provider-completion";
import { verificationTone } from "@/lib/domain/status-tone";
import { requireRole } from "@/server/auth/session";
import { getProviderWorkspace } from "@/server/data/provider-workspace";

export const metadata: Metadata = { title: "Verification" };

const STATUS_COPY: Record<string, string> = {
  DRAFT: "Your application hasn't been submitted yet.",
  SUBMITTED: "Submitted. A reviewer will pick it up soon.",
  UNDER_REVIEW: "A reviewer is checking your documents.",
  ADDITIONAL_INFORMATION_REQUIRED: "Our reviewer needs more information before deciding.",
  APPROVED: "Approved. Your profile is live for customers.",
  REJECTED: "Your application was not approved. You can apply again.",
  EXPIRED: "Your verification has expired. Please apply again.",
};

export default async function ProviderVerificationPage() {
  const user = await requireRole("PROVIDER");
  const w = await getProviderWorkspace(user.id);
  const t = await getTranslations("status.verification");
  const app = w.application;
  const identityActive = w.credentials.some((c) => c.type === "IDENTITY");
  const canStartNew =
    !app ||
    app.status === "REJECTED" ||
    app.status === "EXPIRED" ||
    (app.status === "APPROVED" && !identityActive);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Verification"
        description="Our team reviews your documents manually before customers can book you."
        actions={app && <StatusBadge label={t(app.status)} tone={verificationTone[app.status]} />}
      />

      <section className="rounded-2xl border bg-card p-5">
        <p>
          {app ? STATUS_COPY[app.status] : "You haven't started a verification application yet."}
        </p>
        {app?.status === "APPROVED" && !identityActive && (
          <p className="mt-2 text-sm text-warning-foreground">
            Your identity badge was removed after your legal name changed. Submit a new application
            to go live again.
          </p>
        )}
        {app?.decisionReason && (app.status === "REJECTED" || app.status === "APPROVED") && (
          <p className="mt-3 rounded-lg bg-muted p-3 text-sm">
            <span className="font-medium">Reviewer note:</span> {app.decisionReason}
          </p>
        )}
        {app?.status === "ADDITIONAL_INFORMATION_REQUIRED" && app.infoRequestMessage && (
          <div className="mt-3 rounded-lg bg-warning-subtle p-3 text-sm">
            <p className="font-medium text-warning-foreground">Requested:</p>
            <p className="mt-1 whitespace-pre-line">{app.infoRequestMessage}</p>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {app && isApplicationEditable(app.status) && (
            <Button asChild>
              <Link
                href={app.status === "DRAFT" ? "/provider/onboarding" : "/provider/onboarding/7"}
              >
                {app.status === "DRAFT" ? "Continue application" : "Respond and resubmit"}
              </Link>
            </Button>
          )}
          {canStartNew && (
            <Button asChild variant={app ? "outline" : "default"}>
              <Link href="/provider/onboarding/6">
                {app ? "Start a new application" : "Start verification"}
              </Link>
            </Button>
          )}
        </div>
      </section>

      {w.credentials.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Your public badges</h2>
          <ul className="space-y-2">
            {w.credentials.map((c) => (
              <li
                key={`${c.type}-${c.label}`}
                className="flex items-center gap-2 rounded-lg border bg-card p-3 text-sm"
              >
                <BadgeCheck className="size-4 text-primary" aria-hidden="true" />
                {c.label}{" "}
                <span className="text-muted-foreground">
                  · {formatNepalDateTime(c.verifiedAt, { hour: undefined, minute: undefined })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {app && (
        <section className="space-y-3">
          <h2 className="font-semibold">Documents</h2>
          <PrivacyNote />
          <DocumentManager documents={app.documents} editable={false} />
        </section>
      )}

      {app && app.history.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">History</h2>
          <ol className="space-y-3 border-l pl-5">
            {app.history.map((h, i) => (
              <li key={i} className="relative text-sm">
                <span
                  className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full bg-primary ring-4 ring-background"
                  aria-hidden="true"
                />
                <p className="font-medium">{t(h.status)}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="size-3" aria-hidden="true" />
                  {formatNepalDateTime(h.at)}
                </p>
                {h.reason && <p className="mt-1 text-muted-foreground">{h.reason}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
