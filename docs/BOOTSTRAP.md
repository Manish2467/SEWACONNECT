# Bootstrapping staff access

SewaConnect never ships with an administrator account or a hardcoded password.
The first `SUPER_ADMIN` is created once, by someone who holds the Supabase
secret key, using a script that the database itself guards.

## Create the first super administrator

1. Make sure these are set (in `.env.local` locally, or in the shell for production):
   `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL`.
2. Run:

   ```bash
   pnpm bootstrap:super-admin --email owner@example.com
   ```

3. What happens:
   - If no account exists for the email, Supabase sends an **invitation email**. The
     person opens it, lands on `/reset-password`, and chooses their own password.
     Nothing is ever set by the script.
   - The script calls `public.bootstrap_super_admin()`. That function:
     - can only be executed by the service role, not by signed-in users or anonymous visitors;
     - **refuses if any SUPER_ADMIN already exists**;
     - refuses provider accounts (decision D-10);
     - records a `role_change_history` row and an `admins.bootstrap` audit entry.
4. The new administrator signs in at `/admin/login`. They are sent to `/admin/mfa`
   and must set up an authenticator app (TOTP) before the panel opens (decision D-2).

## After bootstrap

- Further staff (MODERATOR, ADMIN, SUPER_ADMIN) are granted by a SUPER_ADMIN
  through `admin_set_role()` (the admin UI arrives in Phase 6). This requires an
  MFA session, a written reason, and is audited. Nobody can change their own roles,
  and the last SUPER_ADMIN cannot be removed.
- Staff accounts cannot also be provider accounts.

## Recovery

If every SUPER_ADMIN loses access (for example, a lost authenticator), a database
owner can grant the role directly with SQL in the Supabase dashboard. Record the
reason in `role_change_history` and `admin_audit_logs` in the same transaction.
The incident runbook in Phase 9 (`BACKUP_AND_RECOVERY.md`) will formalise this.
