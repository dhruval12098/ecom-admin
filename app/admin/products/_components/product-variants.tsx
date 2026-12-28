'use client';

import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatCurrency } from '@/lib/currency';
import { inOrder, mainOf, NEW_VARIANT, oldPrice, type ProductForm, type Variant } from './product-data';
import { Panel } from './product-form';

/** Without a key it is a new one. */
type Draft = Omit<Variant, 'key'> & { key?: string };
const TYPES = [['size', 'Size'], ['weight', 'Weight'], ['pack', 'Pack']] as const;
let count = 0;

function VariantFields({ draft, onChange }: { draft: Draft; onChange: (draft: Draft) => void }) {
  const field = (key: 'name' | 'price' | 'discount' | 'stock' | 'sku', label: string, more: React.ComponentProps<'input'> = {}) => (
    <div>
      <label htmlFor={`variant-${key}`} className="mb-1.5 block text-[13px] font-medium">{label}</label>
      <Input id={`variant-${key}`} value={draft[key]} onChange={(event) => onChange({ ...draft, [key]: event.target.value })} {...more} />
    </div>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {field('name', 'Variant Name', { placeholder: '500 g', required: true, pattern: '.*\\S.*' })}
      <div>
        <label htmlFor="variant-type" className="mb-1.5 block text-[13px] font-medium">Type</label>
        <Select value={draft.type} onValueChange={(type) => onChange({ ...draft, type })}>
          <SelectTrigger id="variant-type" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{TYPES.map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {field('price', 'Price (€)', { type: 'number', min: 0.01, step: '0.01', placeholder: '0.00', required: true })}
      {field('discount', 'Discount (%)', { type: 'number', min: 0, max: 100, step: 'any', placeholder: '0' })}
      {field('stock', 'Stock', { type: 'number', min: 0, step: 1, placeholder: '0', required: true })}
      {field('sku', 'SKU')}
    </div>
  );
}

/** Sizes, weights or packs of one product, each with its own price and stock. Adding and changing happens in a window of its own. */
export function ProductVariants({ form, change }: { form: ProductForm; change: (part: Partial<ProductForm>) => void }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const { variants } = form;
  const main = mainOf(form);
  const keep = (next: Variant[], mainVariant = form.mainVariant) => change({ variants: inOrder(next), hasVariants: next.length > 0, mainVariant });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // The window belongs to the product form, which must not go on or save because of this.
    event.stopPropagation();
    if (!draft) return;
    if (draft.key) keep(variants.map((variant) => (variant.key === draft.key ? { ...draft, key: variant.key } : variant)));
    else {
      count += 1;
      const variant = { ...draft, key: `new-${count}` };
      keep([...variants, variant], main?.key || variant.key);
    }
    setDraft(null);
  };

  return (
    <Panel title="Variants" hint="For a product that is sold in more sizes, weights or packs. Each has its own price and stock.">
      {variants.length > 0 && (
        <div>
          <h3 className="mb-2 text-[13px] font-medium">Added Variants ({variants.length})</h3>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full min-w-[520px] text-[13px]">
              <thead>
                <tr className="border-b border-border bg-muted text-left text-xs text-muted-foreground [&>th]:px-3 [&>th]:py-2 [&>th]:font-medium">
                  <th>Main</th><th>Name</th><th className="text-right">Price</th><th className="text-right">Stock</th><th>SKU</th><th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((variant) => {
                  const crossedOut = oldPrice(variant.price, variant.discount);
                  return (
                    <tr key={variant.key} className="border-b border-border last:border-0 [&>td]:px-3 [&>td]:py-1.5">
                      <td><input type="radio" name="main-variant" aria-label={`${variant.name} is the main variant`} checked={main?.key === variant.key} onChange={() => change({ mainVariant: variant.key })} className="size-4 accent-primary" /></td>
                      <td className="font-medium">{variant.name}</td>
                      <td className="whitespace-nowrap text-right tabular-nums">
                        {crossedOut && <s className="mr-1.5 text-muted-foreground">{formatCurrency(crossedOut)}</s>}
                        {formatCurrency(Number(variant.price))}
                      </td>
                      <td className="text-right tabular-nums">{variant.stock || 0}</td>
                      <td className="text-muted-foreground">{variant.sku || '–'}</td>
                      <td className="whitespace-nowrap text-right">
                        <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label="Edit" title="Edit" onClick={() => setDraft(variant)}><Pencil /></Button>
                        <ConfirmDialog
                          title={`Delete ${variant.name}?`}
                          description="It is removed when you save the product."
                          confirmText="Delete"
                          confirmVariant="destructive"
                          onConfirm={() => keep(variants.filter(({ key }) => key !== variant.key))}
                          trigger={<Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" aria-label="Delete" title="Delete"><Trash2 /></Button>}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Changes here are kept when you save the product.</p>
        </div>
      )}
      <Button type="button" variant="outline" onClick={() => setDraft(NEW_VARIANT)}><Plus /> Add Variant</Button>
      <Dialog open={draft !== null} onOpenChange={(isOpen) => !isOpen && setDraft(null)}>
        {/* A click beside the window does not throw away what was typed. */}
        <DialogContent aria-describedby={undefined} onInteractOutside={(event) => event.preventDefault()}>
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader><DialogTitle>{draft?.key ? 'Edit variant' : 'Add variant'}</DialogTitle></DialogHeader>
            {draft && <VariantFields draft={draft} onChange={setDraft} />}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDraft(null)}>Cancel</Button>
              <Button type="submit">{draft?.key ? 'Save' : 'Add'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
