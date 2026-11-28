"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { setAcceptingBookingsAction } from "../actions";

export function AcceptingBookingsToggle({ initial }: { initial: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor="accepting" className="font-medium">
          Accepting new requests
        </label>
        <p className="text-sm text-muted-foreground">
          Turn off to pause new booking requests (e.g. when you&apos;re fully booked). Your profile
          stays visible.
        </p>
      </div>
      <Switch
        id="accepting"
        checked={on}
        disabled={pending}
        onCheckedChange={(next) =>
          startTransition(async () => {
            setOn(next);
            const r = await setAcceptingBookingsAction(next);
            if (!r.ok) {
              setOn(!next);
              toast.error(r.message);
              return;
            }
            toast.success(next ? "You're accepting new requests" : "New requests paused");
            router.refresh();
          })
        }
      />
    </div>
  );
}
