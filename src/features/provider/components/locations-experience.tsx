"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Briefcase, Loader2, Plus, Trash2, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/features/auth/components/submit-button";
import { useActionForm } from "@/features/auth/components/use-action-form";
import { experienceSchema, type ExperienceInput } from "@/lib/validation/provider";
import type { DistrictOption, LocalLevelOption, ProvinceOption } from "@/server/data/locations";
import {
  addExperienceAction,
  removeExperienceAction,
  saveQualificationsAction,
  saveServiceAreasAction,
} from "../actions";

type Area = { id: number; name: string; district: string };

/**
 * Choose municipalities served (browse province → district, tick
 * municipalities) and the base municipality. Saved atomically in one RPC.
 */
export function ServiceAreasForm({
  provinces,
  districts,
  initialAreas,
  initialBaseId,
  onSaved,
  submitLabel = "Save areas",
}: {
  provinces: ProvinceOption[];
  districts: DistrictOption[];
  initialAreas: Area[];
  initialBaseId: number | null;
  onSaved?: () => void;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Area[]>(initialAreas);
  const [baseId, setBaseId] = useState<number | null>(initialBaseId ?? initialAreas[0]?.id ?? null);
  const [provinceId, setProvinceId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [options, setOptions] = useState<LocalLevelOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!districtId) return;
    const controller = new AbortController();
    fetch(`/api/locations?districtId=${districtId}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((b: { data: LocalLevelOption[] }) => setOptions(b.data))
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [districtId]);

  const districtName = districts.find((d) => String(d.id) === districtId)?.name ?? "";
  const toggle = (opt: LocalLevelOption, on: boolean) =>
    setSelected((cur) =>
      on
        ? cur.some((a) => a.id === opt.id)
          ? cur
          : [...cur, { id: opt.id, name: opt.name, district: districtName }]
        : cur.filter((a) => a.id !== opt.id),
    );
  const effectiveBase = selected.some((a) => a.id === baseId) ? baseId : (selected[0]?.id ?? null);

  return (
    <div className="space-y-6">
      <FormAlert message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="area-province">Province</FieldLabel>
          <Select
            value={provinceId}
            onValueChange={(v) => {
              setProvinceId(v);
              setDistrictId("");
              setOptions([]);
            }}
          >
            <SelectTrigger id="area-province" className="w-full">
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              {provinces.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="area-district">District</FieldLabel>
          <Select
            value={districtId}
            disabled={!provinceId}
            onValueChange={(v) => {
              setDistrictId(v);
              setOptions([]);
              setLoading(true);
            }}
          >
            <SelectTrigger id="area-district" className="w-full">
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              {districts
                .filter((d) => String(d.provinceId) === provinceId)
                .map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>
                    {d.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      {districtId && (
        <fieldset className="rounded-xl border p-4">
          <legend className="px-1 text-sm font-medium">Municipalities in {districtName}</legend>
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Loading…
            </p>
          ) : options.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No municipalities are listed for this district yet.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {options.map((o) => (
                <label key={o.id} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={selected.some((a) => a.id === o.id)}
                    onCheckedChange={(c) => toggle(o, c === true)}
                  />
                  {o.name}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}

      <div>
        <p className="mb-2 text-sm font-medium">Areas you serve ({selected.length})</p>
        {selected.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            None yet. Choose a district above and tick the municipalities you cover.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {selected.map((a) => (
              <li
                key={a.id}
                className="inline-flex items-center gap-1 rounded-full border bg-card py-1 pr-1 pl-3 text-sm"
              >
                {a.name} <span className="text-muted-foreground">({a.district})</span>
                <button
                  type="button"
                  className="rounded-full p-1 hover:bg-muted"
                  aria-label={`Remove ${a.name}`}
                  onClick={() => setSelected((cur) => cur.filter((x) => x.id !== a.id))}
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected.length > 0 && (
        <Field className="sm:max-w-sm">
          <FieldLabel htmlFor="base-area">Base municipality</FieldLabel>
          <Select
            value={effectiveBase ? String(effectiveBase) : ""}
            onValueChange={(v) => setBaseId(Number(v))}
          >
            <SelectTrigger id="base-area" className="w-full">
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              {selected.map((a) => (
                <SelectItem key={a.id} value={String(a.id)}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}

      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            if (!effectiveBase || selected.length === 0) {
              setError("Choose at least one area you serve.");
              return;
            }
            const r = await saveServiceAreasAction({
              baseLocalLevelId: effectiveBase,
              localLevelIds: selected.map((a) => a.id),
            });
            if (!r.ok) {
              setError(r.message);
              return;
            }
            toast.success("Service areas saved");
            router.refresh();
            onSaved?.();
          })
        }
      >
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        {submitLabel}
      </Button>
    </div>
  );
}

export function ExperienceManager({
  items,
}: {
  items: {
    id: string;
    title: string;
    organisation: string | null;
    startYear: number | null;
    endYear: number | null;
  }[];
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(items.length === 0);
  const form = useForm<ExperienceInput>({
    resolver: zodResolver(experienceSchema),
    defaultValues: { title: "", organisation: "", startYear: "", endYear: "", description: "" },
  });
  const { onSubmit, pending, formError } = useActionForm(form, addExperienceAction, () => {
    form.reset();
    setAdding(false);
    router.refresh();
  });

  return (
    <div className="space-y-4">
      {items.length > 0 && (
        <ul className="divide-y rounded-xl border bg-card">
          {items.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-3 p-4">
              <div className="flex gap-3">
                <Briefcase className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
                <div>
                  <p className="font-medium">{e.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {[
                      e.organisation,
                      [e.startYear, e.endYear ?? (e.startYear ? "present" : null)]
                        .filter(Boolean)
                        .join("–"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${e.title}`}
                onClick={async () => {
                  const r = await removeExperienceAction(e.id);
                  if (r.ok) router.refresh();
                  else toast.error(r.message);
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-xl border p-4">
          <FormAlert message={formError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              control={form.control}
              name="title"
              label="Role or job"
              placeholder="e.g. Electrician"
            />
            <TextField
              control={form.control}
              name="organisation"
              label="Employer or business (optional)"
            />
            <TextField
              control={form.control}
              name="startYear"
              label="From (year)"
              inputMode="numeric"
            />
            <TextField
              control={form.control}
              name="endYear"
              label="To (year, blank if current)"
              inputMode="numeric"
            />
          </div>
          <div className="flex gap-2">
            <SubmitButton pending={pending}>Add experience</SubmitButton>
            {items.length > 0 && (
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      ) : (
        <Button variant="outline" onClick={() => setAdding(true)}>
          <Plus aria-hidden="true" />
          Add experience
        </Button>
      )}
    </div>
  );
}

export function QualificationsForm({
  defaults,
  disabled,
  onSaved,
  submitLabel = "Save",
}: {
  defaults: { qualificationsSummary: string; referencesSummary: string };
  disabled: boolean;
  onSaved?: () => void;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(defaults.qualificationsSummary);
  const [r, setR] = useState(defaults.referencesSummary);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-4">
      <FormAlert message={error} />
      <Field>
        <FieldLabel htmlFor="qualifications">Training and qualifications (optional)</FieldLabel>
        <Textarea
          id="qualifications"
          rows={3}
          maxLength={2000}
          disabled={disabled}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="e.g. CTEVT Level 1 Electrician, 2019. Upload the certificate in the Documents step."
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="references">References (optional)</FieldLabel>
        <Textarea
          id="references"
          rows={3}
          maxLength={2000}
          disabled={disabled}
          value={r}
          onChange={(e) => setR(e.target.value)}
          placeholder="Name and phone of a previous employer or client who agreed to be contacted."
        />
      </Field>
      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={pending || disabled}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await saveQualificationsAction({
              qualificationsSummary: q,
              referencesSummary: r,
            });
            if (!res.ok) {
              setError(res.message);
              return;
            }
            router.refresh();
            onSaved?.();
          })
        }
      >
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        {submitLabel}
      </Button>
    </div>
  );
}
