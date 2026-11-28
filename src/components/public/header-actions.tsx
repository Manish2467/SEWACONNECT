import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SheetClose } from "@/components/ui/sheet";
import { AccountMenu } from "@/components/dashboard/account-menu";
import { homePathForRoles } from "@/lib/auth/redirects";
import { getSessionUser } from "@/server/auth/session";

/*
 * Session-aware header pieces. Each is rendered inside <Suspense> so the page
 * shell stays static; the mobile menu itself is static and only its account
 * buttons stream in (avoids re-mounting an open menu).
 */

export async function DesktopAccount() {
  const user = await getSessionUser();
  if (!user) return <DesktopSignedOut />;
  return (
    <>
      <Button asChild variant="outline" className="hidden sm:inline-flex">
        <Link href={homePathForRoles(user.roles)}>Dashboard</Link>
      </Button>
      <AccountMenu name={user.fullName} email={user.email} />
    </>
  );
}

export function DesktopSignedOut() {
  return (
    <>
      <Button asChild variant="ghost" className="hidden sm:inline-flex">
        <Link href="/login">Log in</Link>
      </Button>
      <Button asChild className="hidden sm:inline-flex">
        <Link href="/register">Sign up</Link>
      </Button>
    </>
  );
}

export async function MobileAccount() {
  const user = await getSessionUser();
  if (!user) return <MobileSignedOut />;
  return (
    <SheetClose asChild>
      <Button asChild size="lg">
        <Link href={homePathForRoles(user.roles)}>Dashboard</Link>
      </Button>
    </SheetClose>
  );
}

export function MobileSignedOut() {
  return (
    <>
      <SheetClose asChild>
        <Button asChild variant="outline" size="lg">
          <Link href="/login">Log in</Link>
        </Button>
      </SheetClose>
      <SheetClose asChild>
        <Button asChild size="lg">
          <Link href="/register">Sign up</Link>
        </Button>
      </SheetClose>
    </>
  );
}
