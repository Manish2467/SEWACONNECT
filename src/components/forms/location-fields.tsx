"use client";

import { useEffect, useId, useState } from "react";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DistrictOption, LocalLevelOption, ProvinceOption } from "@/server/data/locations";

type LocationFieldsProps = {
  provinces: ProvinceOption[];
  districts: DistrictOption[];
  value: number | undefined;
  onChange: (localLevelId: number | undefined) => void;
  error?: string;
  label?: string;
  disabled?: boolean;
  /** Pre-select the cascade when editing a saved location. */
  initial?: { provinceId: number; districtId: number } | null;
};

/**
 * Province → District → Municipality cascade. Municipalities load on demand
 * from /api/locations so the full national list is never shipped up front.
 */
export function LocationFields({
  provinces,
  districts,
  value,
  onChange,
  error,
  label = "Municipality",
  disabled,
}: LocationFieldsProps) {
  const id = useId();
  const [provinceId, setProvinceId] = useState<string>("");
  const [districtId, setDistrictId] = useState<string>("");
  const [localLevels, setLocalLevels] = useState<LocalLevelOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!districtId) return;
    const controller = new AbortController();
    fetch(`/api/locations?districtId=${districtId}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: { data: LocalLevelOption[] }) => {
        setLocalLevels(body.data);
        setLoadError(false);
      })
      .catch((err: unknown) => {
        if ((err as Error).name !== "AbortError") setLoadError(true);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [districtId]);

  const visibleDistricts = districts.filter((d) => String(d.provinceId) === provinceId);

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field>
        <FieldLabel htmlFor={`${id}-province`}>Province</FieldLabel>
        <Select
          value={provinceId}
          disabled={disabled}
          onValueChange={(v) => {
            setProvinceId(v);
            setDistrictId("");
            setLocalLevels([]);
            onChange(undefined);
          }}
        >
          <SelectTrigger id={`${id}-province`} className="w-full">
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
        <FieldLabel htmlFor={`${id}-district`}>District</FieldLabel>
        <Select
          value={districtId}
          disabled={disabled || !provinceId}
          onValueChange={(v) => {
            setDistrictId(v);
            setLocalLevels([]);
            setLoading(true);
            onChange(undefined);
          }}
        >
          <SelectTrigger id={`${id}-district`} className="w-full">
            <SelectValue placeholder="Select" />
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
      <Field data-invalid={error ? "true" : undefined}>
        <FieldLabel htmlFor={`${id}-local`}>{label}</FieldLabel>
        <Select
          value={value ? String(value) : ""}
          disabled={disabled || !districtId || loading}
          onValueChange={(v) => onChange(Number(v))}
        >
          <SelectTrigger
            id={`${id}-local`}
            className="w-full"
            aria-invalid={error ? true : undefined}
          >
            <SelectValue placeholder={loading ? "Loading…" : "Select"} />
          </SelectTrigger>
          <SelectContent>
            {localLevels.map((l) => (
              <SelectItem key={l.id} value={String(l.id)}>
                {l.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {districtId && !loading && !loadError && localLevels.length === 0 && (
          <FieldError>No municipalities are listed for this district yet.</FieldError>
        )}
        {loadError && <FieldError>Couldn&apos;t load municipalities. Try again.</FieldError>}
        {error && <FieldError>{error}</FieldError>}
      </Field>
    </div>
  );
}
