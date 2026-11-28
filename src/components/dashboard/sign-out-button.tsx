"use client";

import { useTransition } from "react";
import { signOutAction } from "@/features/auth/actions";
import { navigateWithFullReload } from "@/features/auth/components/full-reload";

/**
 * Signs out, then fully reloads so no signed-in pages remain in the client
 * cache. Forwards extra props (role, keyboard handlers) so it works as a
 * Radix `asChild` menu item.
 */
export function SignOutButton({ children, onClick, ...props }: React.ComponentProps<"button">) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      {...props}
      disabled={pending || props.disabled}
      onClick={(event) => {
        onClick?.(event);
        startTransition(async () => {
          const result = await signOutAction();
          if (result.ok) navigateWithFullReload(result);
        });
      }}
    >
      {children}
    </button>
  );
}
