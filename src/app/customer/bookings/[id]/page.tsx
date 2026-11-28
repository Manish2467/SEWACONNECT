import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatNepalDateTime } from "@/lib/datetime";
import { bookingTone } from "@/lib/domain/status-tone";
import { requireRole } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const metadata: Metadata = { title: "Booking" };

/*
 * Booking detail (Phase 3: confirmation and status). Timeline actions,
 * cancellation, quotes and messages are added in Phase 5.
 */
export default async function CustomerBookingPage({
  params,
  searchParams,
}: PageProps<"/customer/bookings/[id]">) {
  const user = await requireRole("CUSTOMER");
  const { id } = await params;
  const { created } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const t = await getTranslations("status.booking");

  const supabase = await createSupabaseServerClient();
  const { data: b } = await supabase
    .from("bookings")
    .select(
      `id, reference, status, description, problem_details, special_instructions, requested_slot, ward, created_at, customer_id,
       service:provider_services(title),
       provider:provider_profiles(public_name, slug),
       location:local_levels(name_en, district:districts(name_en)),
       details:booking_private_details(address_line, landmark, contact_phone)`,
    )
    .eq("id", id)
    .maybeSingle();
  // RLS already restricts rows; the explicit owner check keeps intent obvious.
  if (!b || b.customer_id !== user.id) notFound();

  const [start, end] = String(b.requested_slot)
    .replace(/[[\]()"]/g, "")
    .split(",");
  const location = b.location as unknown as {
    name_en: string;
    district: { name_en: string };
  } | null;
  const provider = b.provider as unknown as { public_name: string; slug: string } | null;
  const service = b.service as unknown as { title: string } | null;
  const details = b.details as unknown as {
    address_line: string;
    landmark: string | null;
    contact_phone: string;
  } | null;

  return (
    <div className="space-y-6">
      {created === "1" && (
        <div role="status" className="flex gap-3 rounded-xl bg-success-subtle p-4 text-sm">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">Request sent</p>
            <p className="text-muted-foreground">
              {provider?.public_name ?? "The professional"} has been notified. Your booking is not
              confirmed until they accept it.
            </p>
          </div>
        </div>
      )}
      <PageHeader
        title={service?.title ?? "Booking"}
        description={`Reference ${b.reference}`}
        actions={<StatusBadge label={t(b.status)} tone={bookingTone[b.status]} />}
      />
      <dl className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-2">
        <Item label="Professional">
          {provider ? (
            <Link
              href={`/providers/${provider.slug}`}
              className="font-medium text-primary hover:underline"
            >
              {provider.public_name}
            </Link>
          ) : (
            "—"
          )}
        </Item>
        <Item label="Requested time">
          {start && end
            ? `${formatNepalDateTime(start)} – ${formatNepalDateTime(end, { weekday: undefined, day: undefined, month: undefined, year: undefined })}`
            : "—"}
        </Item>
        <Item label="Location">
          {[
            details?.address_line,
            b.ward ? `Ward ${b.ward}` : null,
            location?.name_en,
            location?.district.name_en,
          ]
            .filter(Boolean)
            .join(", ")}
          {details?.landmark && (
            <span className="block text-muted-foreground">Near {details.landmark}</span>
          )}
        </Item>
        <Item label="Contact phone">{details?.contact_phone ?? "—"}</Item>
        <Item label="Description" wide>
          {b.description}
        </Item>
        {b.problem_details && (
          <Item label="Problem details" wide>
            {b.problem_details}
          </Item>
        )}
        {b.special_instructions && (
          <Item label="Special instructions" wide>
            {b.special_instructions}
          </Item>
        )}
        <Item label="Requested on">{formatNepalDateTime(b.created_at)}</Item>
      </dl>
    </div>
  );
}

function Item({
  label,
  children,
  wide,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-1 text-sm whitespace-pre-line">{children}</dd>
    </div>
  );
}
