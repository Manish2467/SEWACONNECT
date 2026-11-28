"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarOff, Loader2, Plus, Trash2, X } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SubmitButton } from "@/features/auth/components/submit-button";
import { useActionForm } from "@/features/auth/components/use-action-form";
import { formatNepalDateTime, nepalToday } from "@/lib/datetime";
import { DAY_NAMES } from "@/lib/format";
import { availabilitySchema, leaveSchema, type LeaveInput } from "@/lib/validation/provider";
import {
  addLeaveAction,
  removeLeaveAction,
  saveAvailabilityAction,
  type LeaveConflict,
} from "../actions";

type Window = { day: number; start: string; end: string };

const PRESET: Window[] = [0, 1, 2, 3, 4, 5].flatMap((day) => [
  { day, start: "09:00", end: "13:00" },
  { day, start: "14:00", end: "18:00" },
]);

/**
 * Weekly working hours in Nepal time. Several windows per day model breaks
 * (e.g. 09:00–13:00 and 14:00–18:00). Saved atomically.
 */
export function AvailabilityEditor({
  initial,
  onSaved,
}: {
  initial: Window[];
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [windows, setWindows] = useState<Window[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const update = (index: number, patch: Partial<Window>) =>
    setWindows((cur) => cur.map((w, i) => (i === index ? { ...w, ...patch } : w)));

  return (
    <div className="space-y-4">
      <FormAlert message={error} />
      {windows.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4 text-sm">
          <span className="text-muted-foreground">
            No working hours set. Customers can&apos;t book you until you add some.
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => setWindows(PRESET)}>
            Use Sun–Fri, 9 AM–6 PM with a lunch break
          </Button>
        </div>
      )}
      <ul className="divide-y rounded-xl border bg-card">
        {DAY_NAMES.map((name, day) => {
          const dayWindows = windows.map((w, i) => ({ ...w, i })).filter((w) => w.day === day);
          const open = dayWindows.length > 0;
          return (
            <li key={name} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
              <div className="flex w-40 shrink-0 items-center gap-3">
                <Switch
                  id={`day-${day}`}
                  checked={open}
                  aria-label={`Working on ${name}`}
                  onCheckedChange={(on) =>
                    setWindows((cur) =>
                      on
                        ? [...cur, { day, start: "09:00", end: "17:00" }]
                        : cur.filter((w) => w.day !== day),
                    )
                  }
                />
                <label htmlFor={`day-${day}`} className="text-sm font-medium">
                  {name}
                </label>
              </div>
              {open ? (
                <div className="flex-1 space-y-2">
                  {dayWindows.map((w) => (
                    <div key={w.i} className="flex items-center gap-2">
                      <Input
                        type="time"
                        step={900}
                        value={w.start}
                        aria-label={`${name} start`}
                        className="min-w-0 flex-1 sm:w-36 sm:flex-none"
                        onChange={(e) => update(w.i, { start: e.target.value })}
                      />
                      <span className="text-muted-foreground">to</span>
                      <Input
                        type="time"
                        step={900}
                        value={w.end}
                        aria-label={`${name} end`}
                        className="min-w-0 flex-1 sm:w-36 sm:flex-none"
                        onChange={(e) => update(w.i, { end: e.target.value })}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${name} ${w.start}–${w.end}`}
                        onClick={() => setWindows((cur) => cur.filter((_, i) => i !== w.i))}
                      >
                        <X />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto px-0"
                    onClick={() =>
                      setWindows((cur) => [...cur, { day, start: "14:00", end: "18:00" }])
                    }
                  >
                    <Plus aria-hidden="true" />
                    Add hours
                  </Button>
                </div>
              ) : (
                <p className="pt-2 text-sm text-muted-foreground">Closed</p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">
        Times are Nepal time. Changing hours doesn&apos;t affect bookings you already accepted.
      </p>
      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const parsed = availabilitySchema.safeParse(windows);
            if (!parsed.success) {
              setError(parsed.error.issues[0]?.message ?? "Check your working hours.");
              return;
            }
            const r = await saveAvailabilityAction(parsed.data);
            if (!r.ok) {
              setError(r.message);
              return;
            }
            toast.success("Working hours saved");
            router.refresh();
            onSaved?.();
          })
        }
      >
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Save working hours
      </Button>
    </div>
  );
}

const REASONS = { HOLIDAY: "Holiday", LEAVE: "Leave", OTHER: "Other" } as const;

export function LeaveManager({
  items,
}: {
  items: { id: string; start: string; end: string; reasonType: string; note: string | null }[];
}) {
  const router = useRouter();
  const [conflicts, setConflicts] = useState<LeaveConflict[]>([]);
  const today = nepalToday();
  const form = useForm<LeaveInput>({
    resolver: zodResolver(leaveSchema),
    defaultValues: { startDate: "", endDate: "", reasonType: "LEAVE", note: "" },
  });
  const { onSubmit, pending, formError } = useActionForm(form, addLeaveAction, (r) => {
    setConflicts(r.data.conflicts);
    form.reset({ startDate: "", endDate: "", reasonType: "LEAVE", note: "" });
    toast.success("Time off added");
    router.refresh();
  });
  const dateFmt = (iso: string) =>
    formatNepalDateTime(iso, { hour: undefined, minute: undefined, weekday: undefined });

  return (
    <div className="space-y-4">
      {conflicts.length > 0 && (
        <div
          role="alert"
          className="rounded-lg bg-warning-subtle p-3 text-sm text-warning-foreground"
        >
          <p className="font-medium">You have accepted bookings during this time:</p>
          <ul className="mt-1 list-disc pl-5">
            {conflicts.map((c) => (
              <li key={c.reference}>
                {c.reference} on {formatNepalDateTime(c.start)}
              </li>
            ))}
          </ul>
          <p className="mt-1">
            Reschedule or cancel them so your customers aren&apos;t left waiting.
          </p>
        </div>
      )}
      {items.length > 0 ? (
        <ul className="divide-y rounded-xl border bg-card">
          {items.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 p-3 text-sm">
              <span className="flex items-center gap-2">
                <CalendarOff className="size-4 text-muted-foreground" aria-hidden="true" />
                {dateFmt(l.start)} –{" "}
                {dateFmt(new Date(new Date(l.end).getTime() - 1).toISOString())}
                <span className="text-muted-foreground">
                  · {REASONS[l.reasonType as keyof typeof REASONS] ?? l.reasonType}
                </span>
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Remove time off"
                onClick={async () => {
                  const r = await removeLeaveAction(l.id);
                  if (r.ok) router.refresh();
                  else toast.error(r.message);
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No upcoming time off.</p>
      )}
      <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-xl border p-4">
        <FormAlert message={formError} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Controller
            control={form.control}
            name="startDate"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid ? "true" : undefined}>
                <FieldLabel htmlFor="leave-start">From</FieldLabel>
                <Input id="leave-start" type="date" min={today} {...field} />
                {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="endDate"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid ? "true" : undefined}>
                <FieldLabel htmlFor="leave-end">To (inclusive)</FieldLabel>
                <Input id="leave-end" type="date" min={today} {...field} />
                {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="reasonType"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="leave-reason">Reason</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="leave-reason" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(REASONS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
        </div>
        <TextField
          control={form.control}
          name="note"
          label="Note (private, optional)"
          maxLength={300}
        />
        <SubmitButton pending={pending}>Add time off</SubmitButton>
      </form>
    </div>
  );
}
