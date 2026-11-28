"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/features/auth/components/submit-button";
import { useActionForm } from "@/features/auth/components/use-action-form";
import type { PricingType } from "@/lib/domain/status";
import { formatPrice } from "@/lib/format";
import { publicMediaUrl } from "@/lib/storage";
import { serviceSchema, type ServiceInput } from "@/lib/validation/provider";
import type { CategoryOption } from "@/server/data/categories";
import type { WorkspaceService } from "@/server/data/provider-workspace";
import {
  deleteServiceAction,
  finalizePortfolioAction,
  removePortfolioAction,
  saveServiceAction,
} from "../actions";
import { useDirectUpload } from "./use-direct-upload";

const PRICING_LABELS: Record<PricingType, { label: string; hint: string }> = {
  FIXED: { label: "Fixed price", hint: "One price for the whole job." },
  STARTING_FROM: {
    label: "Starting from",
    hint: "The minimum price; the final price depends on the job.",
  },
  HOURLY: { label: "Hourly rate", hint: "Charged per hour of work." },
  REQUIRES_INSPECTION: {
    label: "Price after inspection",
    hint: "You'll quote after seeing the job.",
  },
  CUSTOM_QUOTE: { label: "Custom quotation", hint: "You'll send a quote based on the request." },
};

export function ServiceManager({
  services,
  categories,
}: {
  services: WorkspaceService[];
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<WorkspaceService | "new" | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-4">
      {services.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No services yet"
          description="Add the services you offer. Customers choose one when they request a booking."
          action={
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" />
              Add a service
            </Button>
          }
        />
      ) : (
        <>
          <ul className="divide-y rounded-xl border bg-card">
            {services.map((s) => (
              <li
                key={s.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{s.title}</p>
                    {!s.isActive && <StatusBadge label="Inactive" tone="neutral" />}
                    {s.moderationStatus !== "ACTIVE" && (
                      <StatusBadge label="Hidden by moderation" tone="danger" />
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {s.categoryName} · {formatPrice(s.pricingType, s.priceAmount, s.priceUnit)}
                  </p>
                  {s.moderationReason && (
                    <p className="mt-1 text-sm text-destructive">{s.moderationReason}</p>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(s)}
                    aria-label={`Edit ${s.title}`}
                  >
                    <Pencil aria-hidden="true" />
                    Edit
                  </Button>
                  <ConfirmDialog
                    trigger={
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        aria-label={`Remove ${s.title}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    }
                    title="Remove this service?"
                    description="Customers will no longer see it. Past bookings for this service are kept."
                    confirmLabel="Remove"
                    cancelLabel="Cancel"
                    destructive
                    onConfirm={async () => {
                      const result = await deleteServiceAction(s.id);
                      if (!result.ok) {
                        toast.error(result.message);
                        throw new Error(result.message);
                      }
                      toast.success("Service removed");
                      startTransition(() => router.refresh());
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <Button variant="outline" onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" />
            Add another service
          </Button>
        </>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Add a service" : "Edit service"}</DialogTitle>
            <DialogDescription>Describe one service and how you price it.</DialogDescription>
          </DialogHeader>
          {editing !== null && (
            <ServiceForm
              key={editing === "new" ? "new" : editing.id}
              service={editing === "new" ? null : editing}
              categories={categories}
              onSaved={() => {
                setEditing(null);
                router.refresh();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ServiceForm({
  service,
  categories,
  onSaved,
}: {
  service: WorkspaceService | null;
  categories: CategoryOption[];
  onSaved: () => void;
}) {
  const form = useForm<ServiceInput>({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      id: service?.id,
      categorySlug: service?.categorySlug ?? "",
      title: service?.title ?? "",
      description: service?.description ?? "",
      pricingType: service?.pricingType ?? ("" as PricingType),
      priceAmount: service?.priceAmount ?? "",
      priceUnit: service?.priceUnit ?? "",
      isActive: service?.isActive ?? true,
    },
  });
  const pricingType = useWatch({ control: form.control, name: "pricingType" });
  const priced =
    pricingType === "FIXED" || pricingType === "STARTING_FROM" || pricingType === "HOURLY";
  const { onSubmit, pending, formError } = useActionForm(form, saveServiceAction, () => {
    toast.success(service ? "Service updated" : "Service added");
    onSaved();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormAlert message={formError} />
      <Controller
        control={form.control}
        name="categorySlug"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid ? "true" : undefined}>
            <FieldLabel htmlFor="categorySlug">Category</FieldLabel>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger
                id="categorySlug"
                className="w-full"
                aria-invalid={fieldState.invalid || undefined}
              >
                <SelectValue placeholder="Choose a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.slug} value={c.slug}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
          </Field>
        )}
      />
      <TextField
        control={form.control}
        name="title"
        label="Service title"
        placeholder="e.g. House wiring and repairs"
      />
      <Controller
        control={form.control}
        name="description"
        render={({ field }) => (
          <Field>
            <FieldLabel htmlFor="description">Description (optional)</FieldLabel>
            <Textarea
              id="description"
              rows={3}
              maxLength={2000}
              {...field}
              value={field.value ?? ""}
            />
          </Field>
        )}
      />
      <Controller
        control={form.control}
        name="pricingType"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid ? "true" : undefined}>
            <FieldLabel htmlFor="pricingType">Pricing</FieldLabel>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger
                id="pricingType"
                className="w-full"
                aria-invalid={fieldState.invalid || undefined}
              >
                <SelectValue placeholder="How do you price this?" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(PRICING_LABELS) as PricingType[]).map((k) => (
                  <SelectItem key={k} value={k}>
                    {PRICING_LABELS[k].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {pricingType && <FieldDescription>{PRICING_LABELS[pricingType].hint}</FieldDescription>}
            {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
          </Field>
        )}
      />
      {priced && (
        <TextField
          control={form.control}
          name="priceAmount"
          label={pricingType === "HOURLY" ? "Rate per hour (NPR)" : "Price (NPR)"}
          inputMode="numeric"
        />
      )}
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Field orientation="horizontal" className="justify-between">
            <FieldLabel htmlFor="isActive">Visible to customers</FieldLabel>
            <Switch id="isActive" checked={field.value} onCheckedChange={field.onChange} />
          </Field>
        )}
      />
      <SubmitButton pending={pending}>{service ? "Save changes" : "Add service"}</SubmitButton>
    </form>
  );
}

export function PortfolioManager({
  items,
}: {
  items: { id: string; path: string; caption: string | null }[];
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const { upload, busy, error } = useDirectUpload("portfolio");
  const full = items.length >= 12;

  return (
    <div className="space-y-4">
      {items.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {items.map((m) => {
            const url = publicMediaUrl(m.path);
            return (
              <li
                key={m.id}
                className="group relative aspect-square overflow-hidden rounded-xl border bg-muted"
              >
                {url && (
                  <Image
                    src={url}
                    alt={m.caption ?? "Portfolio photo"}
                    fill
                    sizes="200px"
                    className="object-cover"
                  />
                )}
                <Button
                  type="button"
                  size="icon-sm"
                  variant="secondary"
                  className="absolute top-2 right-2"
                  aria-label={`Remove photo${m.caption ? ` ${m.caption}` : ""}`}
                  onClick={async () => {
                    const r = await removePortfolioAction(m.id);
                    if (r.ok) router.refresh();
                    else toast.error(r.message);
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field className="sm:max-w-xs">
          <FieldLabel htmlFor="portfolio-caption">Caption (optional)</FieldLabel>
          <Input
            id="portfolio-caption"
            value={caption}
            maxLength={200}
            onChange={(e) => setCaption(e.target.value)}
          />
        </Field>
        <Button
          type="button"
          variant="outline"
          disabled={busy || full}
          onClick={() => input.current?.click()}
        >
          {busy ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus aria-hidden="true" />
          )}
          Add photo
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Photos of your own work, up to 12. Location data is removed from photos automatically.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="Upload portfolio photo"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          if (
            await upload(file, (path) => finalizePortfolioAction({ incomingPath: path, caption }))
          ) {
            setCaption("");
            toast.success("Photo added");
            router.refresh();
          }
        }}
      />
    </div>
  );
}
