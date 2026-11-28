import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  className?: string;
  /** Hide on small screens; the mobile card view still shows it via `mobile`. */
  hideOnMobile?: boolean;
};

type DataTableProps<T> = {
  columns: readonly Column<T>[];
  rows: readonly T[];
  getRowKey: (row: T) => string;
  /** Rendered instead of the table when there are no rows. */
  empty: React.ReactNode;
  caption?: string;
  className?: string;
};

/**
 * Presentation-only table for server-paginated data. Sorting, filtering and
 * pagination are driven by URL search params and executed in the database.
 * Never pass an unpaginated full dataset to this component.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  empty,
  caption,
  className,
}: DataTableProps<T>) {
  if (rows.length === 0) return <>{empty}</>;

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      <Table>
        {caption && <caption className="sr-only">{caption}</caption>}
        <TableHeader className="bg-muted/60">
          <TableRow className="hover:bg-transparent">
            {columns.map((col) => (
              <TableHead
                key={col.key}
                className={cn(
                  "h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase",
                  col.hideOnMobile && "hidden md:table-cell",
                  col.className,
                )}
              >
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={getRowKey(row)}>
              {columns.map((col) => (
                <TableCell
                  key={col.key}
                  className={cn("py-3", col.hideOnMobile && "hidden md:table-cell", col.className)}
                >
                  {col.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
