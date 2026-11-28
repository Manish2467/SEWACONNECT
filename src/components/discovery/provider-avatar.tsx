import Image from "next/image";
import { initials } from "@/lib/format";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

export function ProviderAvatar({
  name,
  photoPath,
  size = 56,
  className,
}: {
  name: string;
  photoPath: string | null;
  size?: number;
  className?: string;
}) {
  const url = publicMediaUrl(photoPath);
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-subtle font-semibold text-primary ring-1 ring-border",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.34 }}
    >
      {url ? (
        <Image
          src={url}
          alt={`Photo of ${name}`}
          fill
          sizes={`${size}px`}
          className="object-cover"
        />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
    </div>
  );
}
