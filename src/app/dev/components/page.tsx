import type { Metadata } from "next";
import { Search, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationNav } from "@/components/shared/pagination-nav";
import { CardGridSkeleton, StatGridSkeleton, TableSkeleton } from "@/components/shared/skeletons";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Stepper } from "@/components/shared/stepper";
import { VerificationBadges } from "@/components/shared/verification-badge";
import { assertDevPreview } from "@/lib/dev-preview";
import { BOOKING_STATUSES, VERIFICATION_STATUSES } from "@/lib/domain/status";
import { bookingTone, verificationTone } from "@/lib/domain/status-tone";
import { buildPageMeta } from "@/lib/pagination";
import { ConfirmDemo, DropzoneDemo, ToastDemo } from "./interactive-demos";

export const metadata: Metadata = {
  title: "Component gallery",
  robots: { index: false, follow: false },
};

/** Labelled sample rows for the gallery only. Not used anywhere else. */
type SampleRow = { ref: string; service: string; status: (typeof BOOKING_STATUSES)[number] };
const sampleRows: SampleRow[] = [
  { ref: "SC-DEMO-0001", service: "Sample: Electrical wiring", status: "PENDING" },
  { ref: "SC-DEMO-0002", service: "Sample: Pipe repair", status: "ACCEPTED" },
  { ref: "SC-DEMO-0003", service: "Sample: Deep cleaning", status: "COMPLETED" },
];

export default function ComponentGalleryPage() {
  assertDevPreview();
  const t = useTranslations("status");
  const columns: Column<SampleRow>[] = [
    {
      key: "ref",
      header: "Reference",
      cell: (r) => <span className="font-mono text-xs">{r.ref}</span>,
    },
    { key: "service", header: "Service", cell: (r) => r.service, hideOnMobile: true },
    {
      key: "status",
      header: "Status",
      cell: (r) => <StatusBadge label={t(`booking.${r.status}`)} tone={bookingTone[r.status]} />,
    },
  ];

  return (
    <main id="main" className="container-page space-y-14 py-10">
      <PageHeader
        title="Component gallery"
        description="Development-only preview of the SewaConnect design system. Returns 404 in production."
      />

      <Section title="Colour tokens">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[
            ["primary", "bg-primary"],
            ["primary-hover", "bg-primary-hover"],
            ["primary-subtle", "bg-primary-subtle"],
            ["secondary", "bg-secondary"],
            ["foreground", "bg-foreground"],
            ["muted-fg", "bg-muted-foreground"],
            ["border", "bg-border"],
            ["success", "bg-success"],
            ["warning", "bg-warning"],
            ["destructive", "bg-destructive"],
            ["info", "bg-info"],
            ["background", "bg-background"],
          ].map(([name, cls]) => (
            <div key={name} className="overflow-hidden rounded-lg border">
              <div className={`h-12 ${cls}`} />
              <p className="px-2 py-1.5 font-mono text-xs">{name}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography">
        <div className="space-y-2">
          <p className="text-4xl font-semibold tracking-tight">Find trusted professionals</p>
          <p className="text-2xl font-semibold">Section heading</p>
          <p className="text-base">Body text with comfortable reading measure.</p>
          <p className="text-sm text-muted-foreground">Secondary text for supporting details.</p>
          <p lang="ne" className="text-lg">
            काठमाडौं महानगरपालिका · ललितपुर · पोखरा
          </p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <Button variant="link">Link</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" aria-label="Search">
            <Search />
          </Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Form controls">
        <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="g-name">Full name</FieldLabel>
            <Input id="g-name" placeholder="Sita Sharma" />
            <FieldDescription>As it appears on your ID.</FieldDescription>
          </Field>
          <Field data-invalid="true">
            <FieldLabel htmlFor="g-phone">Phone</FieldLabel>
            <Input id="g-phone" aria-invalid="true" defaultValue="98" />
            <FieldError>Enter a valid Nepali mobile number.</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor="g-district">District</FieldLabel>
            <Select>
              <SelectTrigger id="g-district" className="w-full">
                <SelectValue placeholder="Select district" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="kathmandu">Kathmandu</SelectItem>
                <SelectItem value="lalitpur">Lalitpur</SelectItem>
                <SelectItem value="kaski">Kaski</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="g-notes">Problem details</FieldLabel>
            <Textarea id="g-notes" placeholder="Describe the issue…" />
          </Field>
          <div className="flex items-center gap-2">
            <Checkbox id="g-terms" />
            <Label htmlFor="g-terms">I accept the terms</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="g-switch" />
            <Label htmlFor="g-switch">Accepting bookings</Label>
          </div>
        </div>
      </Section>

      <Section title="Badges">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {BOOKING_STATUSES.map((s) => (
              <StatusBadge key={s} label={t(`booking.${s}`)} tone={bookingTone[s]} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {VERIFICATION_STATUSES.map((s) => (
              <StatusBadge key={s} label={t(`verification.${s}`)} tone={verificationTone[s]} />
            ))}
          </div>
          <VerificationBadges
            credentials={[
              { type: "IDENTITY", verifiedAt: "2026-11-02T05:00:00Z" },
              { type: "QUALIFICATION", verifiedAt: "2026-11-02T05:00:00Z" },
            ]}
          />
          <VerificationBadges credentials={[]} />
          <div className="flex gap-2">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Outline</Badge>
          </div>
        </div>
      </Section>

      <Section title="Cards and stats">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Example metric"
            value="—"
            hint="Values come from real queries"
            icon={Users}
          />
        </div>
        <Card className="mt-4 max-w-sm">
          <CardHeader>
            <CardTitle>Card title</CardTitle>
            <CardDescription>Supporting description</CardDescription>
          </CardHeader>
          <CardContent>Card body content.</CardContent>
          <CardFooter>
            <Button size="sm">Action</Button>
          </CardFooter>
        </Card>
      </Section>

      <Section title="Stepper">
        <Stepper
          current={2}
          steps={[
            { id: "personal", label: "Personal" },
            { id: "professional", label: "Professional" },
            { id: "categories", label: "Services" },
            { id: "locations", label: "Locations" },
            { id: "experience", label: "Experience" },
            { id: "documents", label: "Documents" },
            { id: "review", label: "Review" },
          ]}
        />
      </Section>

      <Section title="Tabs">
        <Tabs defaultValue="all">
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
          </TabsList>
          <TabsContent value="all" className="pt-3 text-sm text-muted-foreground">
            All bookings
          </TabsContent>
          <TabsContent value="pending" className="pt-3 text-sm text-muted-foreground">
            Pending
          </TabsContent>
          <TabsContent value="completed" className="pt-3 text-sm text-muted-foreground">
            Completed
          </TabsContent>
        </Tabs>
      </Section>

      <Section title="Data table and pagination">
        <DataTable
          columns={columns}
          rows={sampleRows}
          getRowKey={(r) => r.ref}
          caption="Sample bookings"
          empty={<EmptyState title="No bookings" />}
        />
        <PaginationNav
          className="mt-4"
          meta={buildPageMeta(3, 20, 245)}
          pathname="/dev/components"
          searchParams={{ status: "PENDING" }}
        />
      </Section>

      <Section title="States">
        <div className="grid gap-4 lg:grid-cols-2">
          <EmptyState
            title="No bookings yet"
            description="When you request a service, it will appear here."
            action={<Button>Find a professional</Button>}
          />
          <ErrorState
            title="Something went wrong"
            description="We couldn't load this content. Please try again."
            reference="a1b2c3"
            action={<Button variant="outline">Try again</Button>}
          />
        </div>
      </Section>

      <Section title="Loading skeletons">
        <div className="space-y-6">
          <StatGridSkeleton />
          <CardGridSkeleton count={3} />
          <TableSkeleton rows={3} />
        </div>
      </Section>

      <Section title="Dialogs, toasts and uploads">
        <div className="space-y-6">
          <ToastDemo />
          <ConfirmDemo />
          <div className="max-w-lg">
            <DropzoneDemo />
          </div>
        </div>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 border-b pb-2 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
