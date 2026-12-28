import { Button } from '@/components/ui/button';

/** A grey bar in the place of something that is still on its way. */
export const Skeleton = ({ className = '' }: { className?: string }) => <span className={`skeleton block rounded ${className}`} aria-hidden="true" />;

type Props = { columns: number; isLoading: boolean; error?: string | null; isEmpty: boolean; empty: string; onRetry?: () => void; rows?: number };

/** The rows of a table that has nothing to show: still loading, failed, or really empty. Never "nothing found" while loading. */
export function TableState({ columns, isLoading, error, isEmpty, empty, onRetry, rows = 8 }: Props) {
  if (isLoading) {
    return Array.from({ length: rows }, (_, row) => (
      <tr key={row} className="border-b border-border" aria-busy="true">
        {Array.from({ length: columns }, (_, column) => (
          <td key={column} className="px-4 py-3"><Skeleton className={column === 0 ? 'h-4 w-3/4' : 'h-4 w-1/2'} /></td>
        ))}
      </tr>
    ));
  }
  if (!error && !isEmpty) return null;
  return (
    <tr>
      <td colSpan={columns} className="px-6 py-12 text-center text-sm text-muted-foreground">
        {error ? (
          <div role="alert" className="space-y-3">
            <p>This could not be loaded: {error}</p>
            {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>}
          </div>
        ) : empty}
      </td>
    </tr>
  );
}
