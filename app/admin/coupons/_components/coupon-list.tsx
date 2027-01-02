'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Plus, Power, Search, Trash2 } from 'lucide-react';
import { CouponDialog, useCategoryNames } from '@/components/admin/coupon-dialog';
import { StatusBadge } from '@/components/admin/status-badge';
import { TableState } from '@/components/admin/table-state';
import { askFirst } from '@/components/ui/ask-first';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';
import { draftOf, newCoupon, rulesOf, sendCoupon, validityOf, valueOf, type Coupon, type CouponDraft } from '@/lib/coupons';
import { showError } from '@/lib/show-error';
import { useApi } from '@/lib/use-api';

const NONE: Coupon[] = [];
const isOver = ({ expiry_date: end }: Coupon) => Boolean(end && new Date(end) < new Date());
const stateOf = (coupon: Coupon) => {
  if (coupon.status !== 'active') return 'inactive';
  if (isOver(coupon)) return 'expired';
  return coupon.starts_at && new Date(coupon.starts_at) > new Date() ? 'scheduled' : 'active';
};
const plural = (count: number) => `${count} coupon${count === 1 ? '' : 's'}`;

/** The list of codes. `open`: the address of one code, or of a new one, opens its window at once. */
export function CouponList({ open }: { open?: number | 'new' }) {
  const router = useRouter();
  const { data: coupons = NONE, error, isLoading, reload } = useApi<Coupon[]>('/api/coupons');
  const { nameOf } = useCategoryNames();
  const [search, setSearch] = useState('');
  const [state, setState] = useState('all');
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [draft, setDraft] = useState<CouponDraft | null>(null);
  const [isClosed, setIsClosed] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const linked = open === 'new' ? null : coupons.find(({ id }) => Number(id) === open);
  const shownDraft = draft ?? (isClosed ? null : open === 'new' ? newCoupon() : linked ? draftOf(linked) : null);
  const words = search.trim().toLowerCase();
  const shown = coupons.filter((coupon) => (state === 'all' || stateOf(coupon) === state) && coupon.code.toLowerCase().includes(words));
  const picked = shown.filter(({ id }) => chosen.has(id));
  const isAll = shown.length > 0 && picked.length === shown.length;

  const close = () => {
    setDraft(null);
    setIsClosed(true);
    if (open) router.replace('/admin/coupons');
  };
  const tick = (ids: number[], isOn: boolean) => setChosen((old) => new Set(isOn ? [...old, ...ids] : [...old].filter((id) => !ids.includes(id))));

  /** The same change for one or more codes, one after another. */
  const forEach = async (list: Coupon[], work: (coupon: Coupon) => Promise<unknown>, done: string) => {
    setIsBusy(true);
    let count = 0;
    try {
      for (const coupon of list) {
        await work(coupon);
        count += 1;
      }
      toast({ title: list.length === 1 ? `Coupon ${done}` : `${plural(count)} ${done}` });
      setChosen(new Set());
    } catch (problem) {
      showError(list.length === 1 ? 'Not changed' : `${count} of ${list.length} ${done}`, problem);
    } finally {
      await reload();
      setIsBusy(false);
    }
  };
  const switchAll = async (list: Coupon[], isActive: boolean) => {
    const name = list.length === 1 ? list[0].code : plural(list.length);
    const isSure = await askFirst({
      title: `Switch ${isActive ? 'on' : 'off'} ${name}?`, yes: isActive ? 'Switch on' : 'Switch off',
      text: isActive ? 'Customers can use it at once.' : 'Customers can no longer use it, also personal codes that were already sent. Orders that were already placed do not change.'
    });
    if (isSure) await forEach(list, (coupon) => sendCoupon('PUT', { ...draftOf(coupon), isActive }), isActive ? 'switched on' : 'switched off');
  };
  const remove = async (list: Coupon[]) => {
    const isSure = await askFirst({
      title: `Delete ${list.length === 1 ? `coupon ${list[0].code}` : plural(list.length)}?`, yes: 'Delete', isDanger: true,
      text: `${list.some((coupon) => coupon.is_personal) ? 'Personal codes that were sent by email stop working too. ' : ''}This cannot be undone. Switching off is enough to stop a code.`
    });
    if (isSure) await forEach(list, ({ id }) => sendCoupon('DELETE', { id }), 'deleted');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Coupons</h1>
          <p className="mt-1 text-sm text-muted-foreground">Discount codes, and the rules for when they work</p>
        </div>
        <Button onClick={() => setDraft(newCoupon())}><Plus /> Add Coupon</Button>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {picked.length > 0 ? (
          <div role="region" aria-label="Chosen coupons" className="flex flex-wrap items-center gap-2 border-b border-border bg-secondary p-3 text-sm">
            <span className="mr-2 font-medium">{picked.length} selected</span>
            <Button size="sm" variant="outline" disabled={isBusy} onClick={() => switchAll(picked, true)}>Switch on</Button>
            <Button size="sm" variant="outline" disabled={isBusy} onClick={() => switchAll(picked, false)}>Switch off</Button>
            <Button size="sm" variant="outline" className="text-destructive" disabled={isBusy} onClick={() => remove(picked)}>Delete</Button>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setChosen(new Set())}>Cancel</Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
            <div className="relative min-w-52 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input aria-label="Search coupons" placeholder="Search..." value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" />
            </div>
            <Select value={state} onValueChange={setState}>
              <SelectTrigger aria-label="Status" className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="scheduled">Scheduled</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <span className="ml-auto text-[13px] tabular-nums text-muted-foreground">{shown.length} of {coupons.length}</span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[13px]">
            <thead>
              <tr className="border-b border-border bg-muted text-left text-xs text-muted-foreground [&>th]:px-4 [&>th]:py-2.5 [&>th]:font-medium">
                <th className="w-10"><Checkbox aria-label="Select all coupons" checked={isAll} disabled={!shown.length} onCheckedChange={(isOn) => tick(shown.map(({ id }) => id), isOn === true)} /></th>
                <th>Code</th><th>Discount</th><th>Rules</th><th>Valid</th><th className="text-right">Used</th><th>Status</th><th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <TableState columns={8} rows={4} isLoading={isLoading} error={error} isEmpty={shown.length === 0} empty="No coupons found." onRetry={reload} />
              {shown.map((coupon) => (
                <tr key={coupon.id} className="border-b border-border last:border-0 hover:bg-muted [&>td]:px-4 [&>td]:py-2.5">
                  <td><Checkbox aria-label={`Select ${coupon.code}`} checked={chosen.has(coupon.id)} onCheckedChange={(isOn) => tick([coupon.id], isOn === true)} /></td>
                  <td className="font-medium text-foreground">
                    {coupon.code}
                    {coupon.is_personal && <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-xs font-normal text-muted-foreground">Personal</span>}
                  </td>
                  <td className="tabular-nums">{valueOf(coupon.discount_type, coupon.discount_value)}</td>
                  <td className="max-w-72 text-muted-foreground">{rulesOf(coupon, nameOf).join(' · ') || 'Everything, for everyone'}</td>
                  <td className="text-muted-foreground">{validityOf(coupon)}</td>
                  <td className="text-right tabular-nums">{coupon.used_count}{coupon.usage_limit ? ` of ${coupon.usage_limit}` : ''}</td>
                  <td><StatusBadge>{stateOf(coupon)}</StatusBadge></td>
                  <td>
                    <div className="flex justify-end gap-0.5">
                      <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground" aria-label={`Edit ${coupon.code}`} disabled={isBusy} onClick={() => setDraft(draftOf(coupon))}><Pencil /></Button>
                      <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground" aria-label={`Switch ${coupon.code} ${coupon.status === 'active' ? 'off' : 'on'}`} disabled={isBusy} onClick={() => switchAll([coupon], coupon.status !== 'active')}><Power /></Button>
                      <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" aria-label={`Delete ${coupon.code}`} disabled={isBusy} onClick={() => remove([coupon])}><Trash2 /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {shownDraft && <CouponDialog key={shownDraft.id ?? 'new'} start={shownDraft} onClose={close} onDone={() => { close(); reload(); }} />}
    </div>
  );
}
