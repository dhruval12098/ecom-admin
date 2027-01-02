'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { askFirst } from '@/components/ui/ask-first';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import { asCoupon, problemOf, rulesOf, sendCoupon, validityOf, valueOf, type Coupon, type CouponDraft } from '@/lib/coupons';
import { showError } from '@/lib/show-error';
import { useApi } from '@/lib/use-api';

type Category = { id: number; name: string };
const NONE: Category[] = [];

/** The names of the product categories, for the rules of a code. */
export const useCategoryNames = () => {
  const { data: categories = NONE } = useApi<Category[]>('/api/categories/tree');
  return { categories, nameOf: (id: number) => categories.find((category) => Number(category.id) === id)?.name ?? `category ${id}` };
};

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="space-y-4 border-t border-border pt-4">
    <legend className="float-left mb-3 w-full text-sm font-semibold text-foreground">{title}</legend>
    <div className="clear-both space-y-4">{children}</div>
  </fieldset>
);

/** One window for every code, new or existing. `onDone` gets the saved code. */
export function CouponDialog({ start, onClose, onDone }: { start: CouponDraft; onClose: () => void; onDone: (coupon: Coupon) => void }) {
  const [draft, setDraft] = useState(start);
  const [isBusy, setIsBusy] = useState(false);
  const { categories, nameOf } = useCategoryNames();
  const change = (changes: Partial<CouponDraft>) => setDraft((old) => ({ ...old, ...changes }));

  const field = (id: string, label: string, name: 'code' | 'value' | 'minimum' | 'uses' | 'usesEach' | 'starts' | 'ends' | 'days', props: React.ComponentProps<typeof Input> = {}, help?: string) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={draft[name]} aria-describedby={help ? `${id}-help` : undefined} onChange={(event) => change({ [name]: event.target.value })} {...props} />
      {help && <p id={`${id}-help`} className="text-xs text-muted-foreground">{help}</p>}
    </div>
  );
  const toggle = (id: string, label: string, name: 'forProducts' | 'forMeals' | 'forDeals' | 'isActive', help?: string, disabled = false) => (
    <div className="flex items-center justify-between gap-4">
      <div>
        <Label htmlFor={id}>{label}</Label>
        {help && <p id={`${id}-help`} className="mt-1 text-xs text-muted-foreground">{help}</p>}
      </div>
      <Switch id={id} aria-describedby={help ? `${id}-help` : undefined} checked={draft[name]} disabled={disabled} onCheckedChange={(isOn) => change({ [name]: isOn })} />
    </div>
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = problemOf(draft);
    if (problem) return showError('Not saved', problem);
    const next = asCoupon(draft);
    const isSure = await askFirst({
      title: `${draft.id ? 'Change' : 'Add'} coupon ${next.code}?`, yes: draft.id ? 'Save changes' : 'Add coupon',
      text: draft.id && next.is_personal ? 'Personal codes that were already sent follow the new rules too. Their end date does not change.' : undefined,
      changes: [`${valueOf(next.discount_type, next.discount_value)} off`, validityOf(next), ...rulesOf(next, nameOf), ...(draft.isActive ? [] : ['Switched off: nobody can use it'])]
    });
    if (!isSure) return;
    setIsBusy(true);
    try {
      const saved = await sendCoupon(draft.id ? 'PUT' : 'POST', draft);
      toast({ title: draft.id ? 'Coupon saved' : 'Coupon added' });
      onDone(saved);
    } catch (error) {
      showError('Not saved', error);
      setIsBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isBusy && onClose()}>
      {/* A click beside the window does not throw away what was typed. */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl" onInteractOutside={(event) => event.preventDefault()}>
        <form onSubmit={submit} className="space-y-5" noValidate>
          <DialogHeader>
            <DialogTitle>{draft.id ? 'Edit coupon' : 'Add coupon'}</DialogTitle>
            <DialogDescription>The shop checks these rules again when the order is placed. Customers can use one code per order.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-3">
            {field('coupon-code', 'Coupon Code', 'code', { maxLength: 40, placeholder: 'SAVE10', autoComplete: 'off' })}
            <div className="space-y-2">
              <Label htmlFor="discount-type">Discount Type</Label>
              <Select value={draft.type} onValueChange={(type) => change({ type: type as CouponDraft['type'] })}>
                <SelectTrigger id="discount-type" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">Percentage (%)</SelectItem>
                  <SelectItem value="fixed">Fixed Amount (EUR)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {field('discount-value', 'Discount Value', 'value', { type: 'number', min: 0, step: '0.01', max: draft.type === 'percentage' ? 100 : undefined })}
          </div>
          {toggle('coupon-active', 'Active', 'isActive', 'Switched off, nobody can use the code.')}

          <Part title="What it is for">
            {toggle('for-products', 'Normal products', 'forProducts')}
            {draft.forProducts && (
              <div className="space-y-3">
                <Label htmlFor="coupon-categories">Categories</Label>
                <Select value={draft.categoryIds ? 'some' : 'all'} onValueChange={(value) => change({ categoryIds: value === 'all' ? null : [] })}>
                  <SelectTrigger id="coupon-categories" className="w-full sm:w-72"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All categories</SelectItem>
                    <SelectItem value="some">Only chosen categories</SelectItem>
                  </SelectContent>
                </Select>
                {draft.categoryIds && (
                  <div role="group" aria-label="Chosen categories" className="grid max-h-44 gap-x-4 gap-y-2 overflow-y-auto rounded-md border border-border p-3 sm:grid-cols-2">
                    {categories.map(({ id, name }) => (
                      <label key={id} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={draft.categoryIds!.includes(Number(id))}
                          onCheckedChange={(isOn) => change({ categoryIds: isOn ? [...draft.categoryIds!, Number(id)] : draft.categoryIds!.filter((other) => other !== Number(id)) })}
                        />
                        {name}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}
            {toggle('for-meals', 'Meals (Tulsi Rasoi)', 'forMeals')}
            {toggle('for-deals', 'Products with a discount (Tulsi Deals)', 'forDeals', 'Switched off, they stay at their own price and the code works on the rest of the cart.')}
          </Part>

          <Part title="Who can use it">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="coupon-who">Customers</Label>
                <Select value={draft.firstOrderOnly ? 'first' : 'all'} onValueChange={(value) => change({ firstOrderOnly: value === 'first' })}>
                  <SelectTrigger id="coupon-who" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Everyone</SelectItem>
                    <SelectItem value="first">First order only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {field('minimum-order', 'Minimum Order (€)', 'minimum', { type: 'number', min: 0, step: '0.01', placeholder: 'No minimum' }, 'Counts only the products the code is for.')}
              {field('usage-limit', 'Usage Limit', 'uses', { type: 'number', min: 1, step: 1, placeholder: 'No limit' }, 'For all customers together.')}
              {field('uses-each', 'Uses per Customer', 'usesEach', { type: 'number', min: 1, step: 1, placeholder: draft.isPersonal ? '1' : 'No limit' }, 'Counted by email address.')}
            </div>
          </Part>

          <Part title="When it works">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="coupon-kind">Kind of code</Label>
                <Select value={draft.isPersonal ? 'personal' : 'shared'} onValueChange={(value) => change({ isPersonal: value === 'personal' })}>
                  <SelectTrigger id="coupon-kind" className="w-full" aria-describedby="coupon-kind-help"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="shared">One code for everyone</SelectItem>
                    <SelectItem value="personal">Personal code by email</SelectItem>
                  </SelectContent>
                </Select>
                <p id="coupon-kind-help" className="text-xs text-muted-foreground">{draft.isPersonal ? 'Each customer gets their own code from the welcome offer.' : 'Anyone who knows the code can type it.'}</p>
              </div>
              {draft.isPersonal && field('valid-days', 'Valid for (days)', 'days', { type: 'number', min: 1, step: 1 }, 'Counted from the day the customer gets the code.')}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {field('start-date', 'Start Date', 'starts', { type: 'date' }, 'Empty: it starts now.')}
              {field('end-date', draft.isPersonal ? 'End Date (optional)' : 'End Date', 'ends', { type: 'date' }, 'The code works until the end of this day.')}
            </div>
          </Part>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={isBusy} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={isBusy}>{isBusy ? 'Saving…' : draft.id ? 'Save Changes' : 'Create Coupon'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
