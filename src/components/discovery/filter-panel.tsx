"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { activeFilterCount, toQueryString, type SearchParams } from "@/lib/search/params";
import type { DistrictOption, LocalLevelOption, ProvinceOption } from "@/server/data/locations";

type FilterPanelProps = {
  basePath: string;
  params: SearchParams;
  provinces: ProvinceOption[];
  districts: DistrictOption[];
  /** Fields kept from the page context (e.g. q, category) when filters change. */
  keep?: Partial<SearchParams>;
};

const ANY = "any";

/**
 * Filter form. Applying writes the filters to the URL (shareable, crawlable);
 * the server then queries the database with them. Desktop: sidebar. Mobile: sheet.
 */
export function FilterPanel(props: FilterPanelProps) {
  const [open, setOpen] = useState(false);
  const count = activeFilterCount(props.params);
  return (
    <>
      <div className="lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="outline">
              <SlidersHorizontal aria-hidden="true" />
              Filters{count > 0 ? ` (${count})` : ""}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-full max-w-sm overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
              <SheetDescription className="sr-only">
                Narrow down the list of professionals.
              </SheetDescription>
            </SheetHeader>
            <div className="px-4 pb-6">
              <FilterForm {...props} onApplied={() => setOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>
      </div>
      <aside className="hidden lg:block" aria-label="Filters">
        <h2 className="mb-4 text-sm font-semibold">Filters</h2>
        <FilterForm {...props} />
      </aside>
    </>
  );
}

function FilterForm({
  basePath,
  params,
  provinces,
  districts,
  keep,
  onApplied,
}: FilterPanelProps & { onApplied?: () => void }) {
  const id = useId();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState({
    province: params.province ? String(params.province) : "",
    district: params.district ? String(params.district) : "",
    municipality: params.municipality ? String(params.municipality) : "",
    verified: params.verified,
    rating: params.rating ? String(params.rating) : ANY,
    minPrice: params.minPrice != null ? String(params.minPrice) : "",
    maxPrice: params.maxPrice != null ? String(params.maxPrice) : "",
    experience: params.experience != null ? String(params.experience) : ANY,
    availableOn: params.availableOn ?? "",
  });
  const [localLevels, setLocalLevels] = useState<LocalLevelOption[]>([]);

  useEffect(() => {
    if (!state.district) return;
    const controller = new AbortController();
    fetch(`/api/locations?districtId=${state.district}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((b: { data: LocalLevelOption[] }) => setLocalLevels(b.data))
      .catch(() => {});
    return () => controller.abort();
  }, [state.district]);

  const set = (patch: Partial<typeof state>) => setState((s) => ({ ...s, ...patch }));
  const num = (v: string) => (v === "" || v === ANY ? undefined : Number(v));

  function apply(next: typeof state) {
    const query = toQueryString({
      ...keep,
      province: num(next.province),
      district: num(next.district),
      municipality: num(next.municipality),
      verified: next.verified,
      rating: num(next.rating),
      minPrice: num(next.minPrice),
      maxPrice: num(next.maxPrice),
      experience: num(next.experience),
      availableOn: next.availableOn || undefined,
      sort: params.sort,
    });
    startTransition(() => router.push(`${basePath}${query}`));
    onApplied?.();
  }

  const visibleDistricts = districts.filter((d) => String(d.provinceId) === state.province);

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        apply(state);
      }}
    >
      <Field>
        <FieldLabel htmlFor={`${id}-province`}>Province</FieldLabel>
        <Select
          value={state.province}
          onValueChange={(v) => set({ province: v, district: "", municipality: "" })}
        >
          <SelectTrigger id={`${id}-province`} className="w-full">
            <SelectValue placeholder="All provinces" />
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
        <FieldLabel htmlFor={`${id}-district`}>District</FieldLabel>
        <Select
          value={state.district}
          disabled={!state.province}
          onValueChange={(v) => {
            setLocalLevels([]);
            set({ district: v, municipality: "" });
          }}
        >
          <SelectTrigger id={`${id}-district`} className="w-full">
            <SelectValue placeholder="All districts" />
          </SelectTrigger>
          <SelectContent>
            {visibleDistricts.map((d) => (
              <SelectItem key={d.id} value={String(d.id)}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-municipality`}>Municipality</FieldLabel>
        <Select
          value={state.municipality}
          disabled={!state.district}
          onValueChange={(v) => set({ municipality: v })}
        >
          <SelectTrigger id={`${id}-municipality`} className="w-full">
            <SelectValue placeholder="All municipalities" />
          </SelectTrigger>
          <SelectContent>
            {localLevels.map((l) => (
              <SelectItem key={l.id} value={String(l.id)}>
                {l.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field orientation="horizontal" className="justify-between">
        <FieldLabel htmlFor={`${id}-verified`}>Identity-verified only</FieldLabel>
        <Switch
          id={`${id}-verified`}
          checked={state.verified}
          onCheckedChange={(v) => set({ verified: v })}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={`${id}-rating`}>Minimum rating</FieldLabel>
        <Select value={state.rating} onValueChange={(v) => set({ rating: v })}>
          <SelectTrigger id={`${id}-rating`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any rating</SelectItem>
            <SelectItem value="4">4 stars and up</SelectItem>
            <SelectItem value="3">3 stars and up</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Price (NPR)</legend>
        <div className="grid grid-cols-2 gap-2">
          <Input
            aria-label="Minimum price"
            inputMode="numeric"
            placeholder="Min"
            value={state.minPrice}
            onChange={(e) => set({ minPrice: e.target.value.replace(/\D/g, "") })}
          />
          <Input
            aria-label="Maximum price"
            inputMode="numeric"
            placeholder="Max"
            value={state.maxPrice}
            onChange={(e) => set({ maxPrice: e.target.value.replace(/\D/g, "") })}
          />
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Services priced after inspection are excluded when filtering by price.
        </p>
      </fieldset>

      <Field>
        <FieldLabel htmlFor={`${id}-experience`}>Experience</FieldLabel>
        <Select value={state.experience} onValueChange={(v) => set({ experience: v })}>
          <SelectTrigger id={`${id}-experience`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any experience</SelectItem>
            <SelectItem value="1">1+ years</SelectItem>
            <SelectItem value="3">3+ years</SelectItem>
            <SelectItem value="5">5+ years</SelectItem>
            <SelectItem value="10">10+ years</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${id}-date`}>Works on</FieldLabel>
        <Input
          id={`${id}-date`}
          type="date"
          value={state.availableOn}
          onChange={(e) => set({ availableOn: e.target.value })}
        />
      </Field>

      <div className="flex gap-2 pt-1">
        <Button type="submit" className="flex-1" disabled={pending}>
          Apply filters
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            const cleared = {
              province: "",
              district: "",
              municipality: "",
              verified: false,
              rating: ANY,
              minPrice: "",
              maxPrice: "",
              experience: ANY,
              availableOn: "",
            };
            setState(cleared);
            apply(cleared);
          }}
        >
          Clear
        </Button>
      </div>
    </form>
  );
}
