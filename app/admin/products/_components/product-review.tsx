import type { ReactNode } from 'react';
import { ImageOff } from 'lucide-react';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/currency';
import type { CategoryNode } from '@/lib/product-list';
import { cn } from '@/lib/utils';
import type { VatRate } from '@/lib/vat';
import { mainOf, oldPrice, type ProductForm } from './product-data';
import { Panel } from './product-form';

type Props = {
  form: ProductForm; category?: CategoryNode; vatRate?: VatRate; missing: { step: number; text: string }[];
  onStep: (step: number) => void; onStatus: (status: ProductForm['status']) => void;
};

/** Everything that was filled in, on one screen, with the choice to publish or not. */
export function ProductReview({ form, category, vatRate, missing, onStep, onStatus }: Props) {
  const main = form.hasVariants ? mainOf(form) : undefined;
  const price = main?.price || form.price;
  const crossedOut = oldPrice(price, main ? main.discount : form.discount);
  const stock = main ? form.variants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0) : Number(form.stock || 0);
  const isHidden = category && String(category.status).toLowerCase() !== 'active';
  const advice = [
    !form.image && { step: 1, text: 'There is no main picture.' },
    stock <= 0 && { step: 2, text: 'The stock is 0, so nobody can order it.' },
    !form.description.trim() && { step: 0, text: 'There is no description.' }
  ].filter((item) => item !== false);

  return (
    <>
      <Panel title="Check your product">
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="flex size-40 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {form.image ? <img src={form.image} alt="Main picture" className="size-full object-contain" /> : <ImageOff className="size-6 text-zinc-500" aria-label="No picture" />}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-base font-semibold">{form.name || 'No name yet'}</p>
            <p className="text-lg font-semibold tabular-nums">
              {Number(price) > 0 ? formatCurrency(Number(price)) : 'No price'}
              {crossedOut && <s className="ml-2 text-sm font-normal text-muted-foreground">{formatCurrency(crossedOut)}</s>}
            </p>
            {form.description && <p className="line-clamp-3 whitespace-pre-line text-[13px] text-muted-foreground">{form.description}</p>}
          </div>
        </div>
        <dl className="divide-y divide-border border-t border-border text-[13px]">
          <Line name="Category" onEdit={() => onStep(0)}>{[category?.name, category?.subcategories.find(({ id }) => String(id) === form.subcategory)?.name].filter(Boolean).join(' › ') || 'Not chosen'}</Line>
          <Line name="Pack size and origin" onEdit={() => onStep(0)}>{[form.weight, form.origin].filter(Boolean).join(' · ') || 'Not filled in'}</Line>
          <Line name="Pictures" onEdit={() => onStep(1)}>{Number(Boolean(form.image)) + form.gallery.length}</Line>
          <Line name={main ? 'Variants' : 'Stock'} onEdit={() => onStep(2)}>
            {main ? form.variants.map((variant) => `${variant.name}: ${formatCurrency(Number(variant.price))}, ${variant.stock || 0} in stock`).join(' · ') : `${stock} in stock`}
          </Line>
          <Line name="Delivery and VAT" onEdit={() => onStep(2)}>{form.isFree ? 'Free shipping' : 'Standard shipping'} · {vatRate ? `${Number(vatRate.percentage)}% VAT, included in the price` : 'VAT'}</Line>
        </dl>
      </Panel>

      {missing.length + advice.length > 0 && (
        <Panel title="Still to do">
          <ul className="space-y-2 text-[13px]">
            {missing.map(({ step, text }) => <Todo key={text} label="Needed" tone="danger" text={`It needs ${text} before it can be published.`} onFix={() => onStep(step)} />)}
            {advice.map(({ step, text }) => <Todo key={text} label="Advice" tone="warning" text={text} onFix={() => onStep(step)} />)}
          </ul>
        </Panel>
      )}

      <Panel title="Who can see it?">
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Product Status">
          {([['active', 'Published', isHidden ? `Its category ${category.name} is hidden, so visitors see it once you show that category.` : 'Visitors can see and buy it right away.'], ['inactive', 'Draft', 'Only you see it. Publish it whenever you are ready.']] as const).map(([status, name, text]) => (
            <label key={status} className={cn('flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring', form.status === status ? 'border-foreground' : 'border-border hover:border-input')}>
              <input type="radio" name="status" value={status} checked={form.status === status} onChange={() => onStatus(status)} className="mt-0.5 size-4 accent-primary" />
              <span><span className="block text-sm font-medium">{name}</span><span className="text-[13px] text-muted-foreground">{text}</span></span>
            </label>
          ))}
        </div>
      </Panel>
    </>
  );
}

function Line({ name, onEdit, children }: { name: string; onEdit: () => void; children: ReactNode }) {
  return (
    <div className="flex items-start gap-4 py-2.5">
      <dt className="w-40 shrink-0 text-muted-foreground max-sm:w-28">{name}</dt>
      <dd className="min-w-0 flex-1 break-words">{children}</dd>
      <button type="button" onClick={onEdit} aria-label={`Change ${name.toLowerCase()}`} className="shrink-0 font-medium underline underline-offset-2 hover:no-underline">Change</button>
    </div>
  );
}

function Todo({ label, tone, text, onFix }: { label: string; tone: 'danger' | 'warning'; text: string; onFix: () => void }) {
  return (
    <li className="flex items-center gap-3">
      <StatusBadge tone={tone}>{label}</StatusBadge>
      <span className="flex-1">{text}</span>
      <Button type="button" variant="outline" size="sm" onClick={onFix}>Fix</Button>
    </li>
  );
}
