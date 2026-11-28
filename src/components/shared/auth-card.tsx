import { cn } from "@/lib/utils";

export function AuthCard({
  title,
  description,
  children,
  footer,
  wide = false,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={cn("w-full", wide ? "max-w-2xl" : "max-w-md")}>
      <div className="rounded-2xl bg-background p-6 shadow-sm ring-1 ring-border sm:p-8">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description && <div className="mt-2 text-sm text-muted-foreground">{description}</div>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
    </div>
  );
}
