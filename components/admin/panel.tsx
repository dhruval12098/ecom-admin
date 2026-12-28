import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A block of a page: a title, sometimes something to press beside it, and what belongs to it. */
export function Panel({ title, hint, action, className, children }: { title: string; hint?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn('min-w-0 overflow-hidden rounded-lg border border-border bg-card', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {hint && <p className="mt-0.5 text-[13px] text-muted-foreground">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A few choices of which one is on, such as a period. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-md bg-secondary p-0.5">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={cn('rounded-[5px] px-3 py-1.5 text-[13px] font-medium transition-colors', value === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export type Figure = { label: string; value: string; note?: ReactNode };

/** The main numbers of a page, side by side in one frame. */
export function Figures({ figures, isLoading }: { figures: Figure[]; isLoading?: boolean }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none" aria-busy={isLoading}>
      {figures.map(({ label, value, note }) => (
        <div key={label} className="bg-card px-5 py-4">
          <dt className="text-[13px] text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-xl font-semibold tracking-tight tabular-nums text-foreground">
            {isLoading ? <span className="skeleton block h-7 w-20 rounded" /> : value}
          </dd>
          {note && !isLoading && <dd className="mt-1 text-xs text-muted-foreground">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}
