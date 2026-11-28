-- =============================================================================
-- Storage buckets and policies (docs/ARCHITECTURE.md §10, SECURITY.md §3.7).
-- Uploads are performed by the server after validation (service role), so
-- clients get almost no direct storage access. Private files are served only
-- through short-lived signed URLs issued after an authorisation check.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('verification-documents', 'verification-documents', false, 10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('booking-attachments', 'booking-attachments', false, 8388608,
    array['image/jpeg', 'image/png', 'image/webp']),
  ('complaint-attachments', 'complaint-attachments', false, 10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('public-media', 'public-media', true, 8388608,
    array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- A provider can list/read their own verification files (e.g. to preview a draft).
-- No other client access to private buckets exists: staff use server-issued signed URLs.
create policy verification_documents_owner_read on storage.objects for select to authenticated
  using (
    bucket_id = 'verification-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- public-media is served via public URLs; writes happen only through the server pipeline.
