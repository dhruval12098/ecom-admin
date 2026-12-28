import { Button } from '@/components/ui/button';

type Props = { page: number; pageSize: number; total: number; onPage: (page: number) => void };

/** "1–35 of 583", with the buttons to go on. */
export function Pager({ page, pageSize, total, onPage }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = (page - 1) * pageSize;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-[13px] text-muted-foreground">
      <p>{total === 0 ? '0' : `${first + 1}–${Math.min(first + pageSize, total)}`} of {total}</p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</Button>
        <span className="min-w-20 text-center tabular-nums">Page {page} of {pages}</span>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}
