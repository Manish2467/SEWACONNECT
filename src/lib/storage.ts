/**
 * Public URL for an object in the public-media bucket (avatars, approved
 * portfolio, category images). Private buckets are never addressed this way.
 */
export function publicMediaUrl(path: string | null | undefined): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path || !base) return null;
  return `${base}/storage/v1/object/public/public-media/${path.split("/").map(encodeURIComponent).join("/")}`;
}
