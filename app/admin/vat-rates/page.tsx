'use client';

import { useState, type FormEvent } from 'react';
import { MoreHorizontal, Pencil, Plus, Power, Search, Star, Trash2 } from 'lucide-react';
import { StatusBadge } from '@/components/admin/status-badge';
import { TableState } from '@/components/admin/table-state';
import { askFirst } from '@/components/ui/ask-first';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import { useIsOwner } from '@/lib/admin-role';
import { API_BASE_URL, apiFetch } from '@/lib/api-client';
import { showError } from '@/lib/show-error';
import { rateName, useVatRates, type VatRate } from '@/lib/vat';

type Draft = { id?: number; name: string; percentage: string; isActive: boolean; isDefault: boolean };
const NEW: Draft = { name: '', percentage: '', isActive: true, isDefault: false };
const draftOf = (rate: VatRate): Draft => ({ id: rate.id, name: rate.name, percentage: String(Number(rate.percentage)), isActive: rate.status === 'active', isDefault: rate.is_default });
const usedBy = ({ products, meals }: VatRate) => `${products} product${products === 1 ? '' : 's'} and ${meals} meal${meals === 1 ? '' : 's'}`;
const SAFE = 'Prices for customers and orders that were already placed do not change.';

const send = async (method: string, id?: number, body?: object) => {
  const response = await apiFetch(`${API_BASE_URL}/api/vat-rates${id ? `/${id}` : ''}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const result = await response.json();
  if (!result.success) throw new Error(result.error || 'The server refused this.');
};
const bodyOf = ({ name, percentage, isActive, isDefault }: Draft) => ({ name: name.trim(), percentage: Number(percentage), status: isActive ? 'active' : 'inactive', is_default: isDefault });

export default function VatRatesPage() {
  const { rates, error, isLoading, reload } = useVatRates();
  const isOwner = useIsOwner();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [draft, setDraft] = useState<Draft>();
  const [isBusy, setIsBusy] = useState(false);

  const words = search.trim().toLowerCase();
  const shown = rates.filter((rate) => (status === 'all' || rate.status === status) && (!words || rateName(rate).toLowerCase().includes(words)));

  const run = async (work: () => Promise<void>, done: string) => {
    setIsBusy(true);
    try {
      await work();
      toast({ title: done });
      setDraft(undefined);
      await reload();
    } catch (problem) {
      showError('Not changed', problem);
      reload();
    } finally {
      setIsBusy(false);
    }
  };

  const save = async (next: Draft, done = 'VAT rate saved') => {
    const old = rates.find(({ id }) => id === next.id);
    if (old && Number(old.percentage) !== Number(next.percentage) && old.products + old.meals > 0) {
      const isSure = await askFirst({
        title: `Change ${Number(old.percentage)}% to ${Number(next.percentage)}%?`,
        text: `New orders for ${usedBy(old)} use the new percentage at once. ${SAFE}`, yes: 'Change the rate'
      });
      if (!isSure) return;
    }
    await run(() => send(next.id ? 'PUT' : 'POST', next.id, bodyOf(next)), done);
  };

  const makeDefault = async (rate: VatRate) => {
    const isSure = await askFirst({
      title: `Make ${rateName(rate)} the default?`,
      text: `Every product and meal without its own rate uses it from now on. ${SAFE}`, yes: 'Make default'
    });
    if (isSure) await save({ ...draftOf(rate), isDefault: true }, 'Default rate changed');
  };

  const remove = async (rate: VatRate) => {
    if (rate.products + rate.meals > 0) {
      const isSure = rate.status === 'active' && await askFirst({
        title: 'This rate is in use', text: `${rateName(rate)} is used by ${usedBy(rate)}, so it cannot be deleted. You can switch it off: then nobody can choose it anymore, and those products keep it.`, yes: 'Switch off'
      });
      if (isSure) await save({ ...draftOf(rate), isActive: false }, 'VAT rate switched off');
      else if (rate.status !== 'active') showError('Not deleted', `${rateName(rate)} is still used by ${usedBy(rate)}. Give them another rate first.`);
      return;
    }
    if (await askFirst({ title: `Delete ${rateName(rate)}?`, text: 'No product uses it. This cannot be undone.', yes: 'Delete', isDanger: true })) await run(() => send('DELETE', rate.id), 'VAT rate deleted');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (draft) save(draft);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">VAT Rates</h1>
          <p className="mt-1 text-sm text-muted-foreground">The rates you can choose for a product or meal. VAT is already inside your prices.</p>
        </div>
        {isOwner && <Button onClick={() => setDraft(NEW)}><Plus /> Add VAT rate</Button>}
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
          <div className="relative min-w-52 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input aria-label="Search VAT rates" placeholder="Search..." value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger aria-label="Status" className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          <span className="ml-auto text-[13px] tabular-nums text-muted-foreground">{shown.length} of {rates.length} rates</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead>
              <tr className="border-b border-border bg-muted text-left text-xs text-muted-foreground [&>th]:px-4 [&>th]:py-2.5 [&>th]:font-medium">
                <th>Name</th><th className="text-right">Rate</th><th className="text-right">Products</th><th className="text-right">Meals</th><th>Status</th><th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <TableState columns={6} rows={3} isLoading={isLoading} error={error} isEmpty={shown.length === 0} empty="No VAT rate found." onRetry={reload} />
              {shown.map((rate) => (
                <tr key={rate.id} className="border-b border-border last:border-0 hover:bg-muted [&>td]:px-4 [&>td]:py-2.5">
                  <td className="font-medium text-foreground">
                    {rate.name}
                    {rate.is_default && <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-xs font-normal text-muted-foreground">Default</span>}
                  </td>
                  <td className="text-right tabular-nums">{Number(rate.percentage)}%</td>
                  <td className="text-right tabular-nums">{rate.products}</td>
                  <td className="text-right tabular-nums">{rate.meals}</td>
                  <td><StatusBadge>{rate.status}</StatusBadge></td>
                  <td>
                    {isOwner && (
                      <div className="flex justify-end gap-0.5">
                        <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground" aria-label={`Edit ${rate.name}`} disabled={isBusy} onClick={() => setDraft(draftOf(rate))}><Pencil /></Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground" aria-label={`More for ${rate.name}`} disabled={isBusy}><MoreHorizontal /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem disabled={rate.is_default || rate.status !== 'active'} onSelect={() => makeDefault(rate)}><Star /> Make default</DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={rate.is_default}
                              onSelect={() => save({ ...draftOf(rate), isActive: rate.status !== 'active' }, rate.status === 'active' ? 'VAT rate switched off' : 'VAT rate switched on')}
                            >
                              <Power /> {rate.status === 'active' ? 'Switch off' : 'Switch on'}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" disabled={rate.is_default} onSelect={() => remove(rate)}><Trash2 /> Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={Boolean(draft)} onOpenChange={(open) => !open && !isBusy && setDraft(undefined)}>
        {/* A click beside the window does not throw away what was typed. */}
        <DialogContent onInteractOutside={(event) => event.preventDefault()}>
          {draft && (
            <form onSubmit={submit} className="space-y-5">
              <DialogHeader>
                <DialogTitle>{draft.id ? 'Edit VAT rate' : 'Add VAT rate'}</DialogTitle>
                <DialogDescription>{draft.id ? SAFE : 'After this you can choose it for a product or meal.'}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <div className="space-y-2">
                  <Label htmlFor="rate-name">Name</Label>
                  <Input id="rate-name" value={draft.name} maxLength={40} required placeholder="Food" onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rate-percentage">Rate (%)</Label>
                  <Input id="rate-percentage" type="number" min={0} max={100} step="0.01" required value={draft.percentage} onChange={(event) => setDraft({ ...draft, percentage: event.target.value })} />
                </div>
              </div>
              {!draft.isDefault && (
                <div className="flex items-center justify-between gap-4">
                  <Label htmlFor="rate-active">Can be chosen for products</Label>
                  <Switch id="rate-active" checked={draft.isActive} onCheckedChange={(isActive) => setDraft({ ...draft, isActive })} />
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" disabled={isBusy} onClick={() => setDraft(undefined)}>Cancel</Button>
                <Button type="submit" disabled={isBusy}>{isBusy ? 'Saving…' : 'Save'}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
