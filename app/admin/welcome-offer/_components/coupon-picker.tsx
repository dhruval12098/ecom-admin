'use client';

import { useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { StatusBadge } from '@/components/admin/status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { rulesOf, stateOf, validityOf, valueOf, type Coupon } from '@/lib/coupons';
import { cn } from '@/lib/utils';

const isUsedUp = ({ usage_limit: most, used_count: used }: Coupon) => Boolean(most && used >= most);
const mayUse = (coupon: Coupon) => ['active', 'scheduled'].includes(stateOf(coupon)) && !isUsedUp(coupon);

/** Every coupon of the shop, to choose the one the welcome offer gives out. `onUse` answers whether it was saved. */
export function CouponPicker({ coupons, chosenId, nameOf, onClose, onNew, onUse }: {
  coupons: Coupon[]; chosenId: number | null; nameOf: (id: number) => string; onClose: () => void; onNew: () => void; onUse: (coupon: Coupon) => Promise<boolean>;
}) {
  const [search, setSearch] = useState('');
  const [id, setId] = useState(chosenId);
  const [isBusy, setIsBusy] = useState(false);
  const words = search.trim().toLowerCase();
  // What can be used comes first.
  const shown = coupons.filter(({ code }) => code.toLowerCase().includes(words)).sort((a, b) => Number(mayUse(b)) - Number(mayUse(a)));
  const chosen = coupons.find((coupon) => Number(coupon.id) === Number(id));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!chosen) return;
    setIsBusy(true);
    if (!(await onUse(chosen))) setIsBusy(false);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isBusy && onClose()}>
      <DialogContent className="sm:max-w-xl" onInteractOutside={(event) => event.preventDefault()}>
        <form onSubmit={submit} className="min-w-0 space-y-4">
          <DialogHeader>
            <DialogTitle>Choose a coupon</DialogTitle>
            <DialogDescription>Every new customer gets a personal copy of it by email, with the same discount and rules.</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input aria-label="Search coupons" placeholder="Search by code..." value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" />
          </div>
          <div role="radiogroup" aria-label="Coupons" className="admin-scrollbar max-h-[45dvh] space-y-2 overflow-y-auto p-0.5">
            {shown.map((coupon) => {
              const isChosen = Number(coupon.id) === Number(id);
              const isAllowed = mayUse(coupon);
              return (
                <label
                  key={coupon.id}
                  className={cn(
                    'flex items-start gap-3 rounded-lg border p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/40',
                    isChosen ? 'border-primary bg-accent' : 'border-border', isAllowed ? 'cursor-pointer hover:bg-muted' : 'cursor-not-allowed opacity-60'
                  )}
                >
                  <input type="radio" name="coupon" aria-label={coupon.code} className="mt-1 accent-primary" checked={isChosen} disabled={!isAllowed} onChange={() => setId(coupon.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="break-all text-sm font-semibold text-foreground">{coupon.code}</span>
                      <span className="text-sm tabular-nums text-foreground">{valueOf(coupon.discount_type, coupon.discount_value)} off</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{[validityOf(coupon), ...rulesOf(coupon, nameOf)].join(' · ')}</span>
                  </span>
                  <StatusBadge tone={isUsedUp(coupon) ? 'neutral' : undefined}>{isUsedUp(coupon) ? 'used up' : stateOf(coupon)}</StatusBadge>
                </label>
              );
            })}
            {!shown.length && <p className="py-8 text-center text-sm text-muted-foreground">No coupons found.</p>}
          </div>
          {chosen && !chosen.is_personal && (
            <p className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">{chosen.code} itself keeps working for everyone who knows it. A personal code such as {chosen.code.toUpperCase().slice(0, 20)}-7KQ2MXPA is sent to each new customer.</p>
          )}
          <DialogFooter className="sm:justify-between">
            <Button type="button" variant="ghost" disabled={isBusy} onClick={onNew}><Plus /> Make a new coupon</Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" disabled={isBusy} onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={isBusy || !chosen || Number(chosen.id) === Number(chosenId)}>{isBusy ? 'Saving…' : 'Use this coupon'}</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
