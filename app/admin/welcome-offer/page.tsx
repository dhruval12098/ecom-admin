'use client';

import { useState, type FormEvent } from 'react';
import { Download, Pencil, Plus, Search, TicketPercent } from 'lucide-react';
import { CouponPicker } from './_components/coupon-picker';
import { PopupExample, type Shown } from './_components/popup-example';
import { CouponDialog, useCategoryNames } from '@/components/admin/coupon-dialog';
import { Pager } from '@/components/admin/pager';
import { StatusBadge } from '@/components/admin/status-badge';
import { Skeleton, TableState } from '@/components/admin/table-state';
import { askFirst } from '@/components/ui/ask-first';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { API_BASE_URL, apiFetch } from '@/lib/api-client';
import { draftOf, newWelcomeCoupon, rulesOf, stateOf, validityOf, valueOf, type Coupon, type CouponDraft } from '@/lib/coupons';
import { downloadCsv } from '@/lib/reports';
import { showError } from '@/lib/show-error';
import { useApi, useSettled } from '@/lib/use-api';

type Offer = { is_active: boolean; is_running: boolean; coupon_id: number | null; title: string; message: string | null; shown: Shown | null; totals: { subscribers: number; codes: number; used: number } };
type Person = {
  email: string; subscriber_id: number | null; source: 'newsletter' | 'account'; joined_at: string;
  code: string | null; expires_at: string | null; sent_at: string | null; is_used: boolean;
};
type People = { total: number; people: Person[] };

const PAGE_SIZE = 25;
const NO_COUPONS: Coupon[] = [];
const NONE: People = { total: 0, people: [] };
const date = (moment: string) => new Date(moment).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const codeState = (person: Person) => {
  if (!person.code) return null;
  if (person.is_used) return 'used';
  if (person.expires_at && new Date(person.expires_at) < new Date()) return 'expired';
  return person.sent_at ? 'sent' : 'not sent yet';
};
const TONES = { used: 'success', expired: 'neutral', sent: 'info', 'not sent yet': 'warning' } as const;

const ask = async (method: string, path: string, body?: object) => {
  const response = await apiFetch(`${API_BASE_URL}${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const result = await response.json();
  if (!result.success) throw new Error(result.error || 'The server refused this.');
  return result.data;
};

function OfferDialog({ offer, onClose, onSave }: { offer: Offer; onClose: () => void; onSave: (offer: Offer) => Promise<boolean> }) {
  const [draft, setDraft] = useState(offer);
  const [isBusy, setIsBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsBusy(true);
    if (!(await onSave(draft))) setIsBusy(false);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !isBusy && onClose()}>
      <DialogContent onInteractOutside={(event) => event.preventDefault()}>
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>Edit the text</DialogTitle>
            <DialogDescription>The discount and its conditions come from the coupon and are added by themselves.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="offer-title">Title</Label>
            <Input id="offer-title" required maxLength={80} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="offer-message">Text (optional)</Label>
            <Textarea id="offer-message" rows={3} maxLength={300} value={draft.message ?? ''} onChange={(event) => setDraft({ ...draft, message: event.target.value })} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isBusy} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={isBusy}>{isBusy ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function WelcomeOfferPage() {
  const { data: offer, error: offerError, reload: reloadOffer } = useApi<Offer>('/api/welcome-offer');
  const { data: coupons = NO_COUPONS, reload: reloadCoupons } = useApi<Coupon[]>('/api/coupons');
  const { nameOf } = useCategoryNames();
  const [isEditing, setIsEditing] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const [codeDraft, setCodeDraft] = useState<CouponDraft | null>(null);

  const [search, setSearch] = useState('');
  const [only, setOnly] = useState('all');
  const [page, setPage] = useState(1);
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [isBusy, setIsBusy] = useState(false);
  const filter = `search=${encodeURIComponent(useSettled(search).trim())}&only=${only}`;
  const { data: list = NONE, error, isLoading, reload } = useApi<People>(`/api/newsletter?${filter}&page=${page}&pageSize=${PAGE_SIZE}`);

  const coupon = coupons.find(({ id }) => Number(id) === Number(offer?.coupon_id));
  const onPage = list.people.flatMap(({ subscriber_id: id }) => (id ? [id] : []));
  const isPageChosen = onPage.length > 0 && onPage.every((id) => chosen.has(id));
  const tick = (ids: number[], isOn: boolean) => setChosen((old) => new Set(isOn ? [...old, ...ids] : [...old].filter((id) => !ids.includes(id))));
  const lookFor = (change: () => void) => {
    change();
    setPage(1);
    // Nobody who is not on the screen is removed by accident.
    setChosen(new Set());
  };

  const save = async (next: Offer, done = 'Welcome offer saved') => {
    try {
      await ask('PUT', '/api/welcome-offer', next);
      toast({ title: done });
      setIsEditing(false);
      await reloadOffer();
      return true;
    } catch (problem) {
      showError('Not saved', problem);
      return false;
    }
  };
  const switchOffer = async (isActive: boolean) => {
    if (!offer) return;
    if (isActive && !coupon) return showError('Not switched on', 'First choose the coupon that customers get.');
    const isSure = await askFirst({
      title: `Switch the pop-up ${isActive ? 'on' : 'off'}?`, yes: isActive ? 'Switch on' : 'Switch off',
      text: isActive ? 'New visitors of the shop see it within two minutes.' : 'The pop-up disappears and no new codes are sent. Codes that customers already have keep working.'
    });
    if (isSure) await save({ ...offer, is_active: isActive }, isActive ? 'Pop-up switched on' : 'Pop-up switched off');
  };
  const attach = async (next: Coupon) => {
    if (!offer) return false;
    const isSure = await askFirst({
      title: `Use ${next.code} for the welcome offer?`, yes: 'Use this coupon',
      text: 'Customers who join from now on get this discount. Codes that were already sent do not change.',
      changes: [`${valueOf(next.discount_type, next.discount_value)} off`, validityOf(next), ...rulesOf(next, nameOf)]
    });
    if (!isSure || !(await save({ ...offer, coupon_id: next.id }, `The pop-up uses ${next.code}`))) return false;
    setIsPicking(false);
    return true;
  };
  /** A new welcome code is used by the pop-up at once. */
  const codeSaved = async (saved: Coupon) => {
    setCodeDraft(null);
    await reloadCoupons();
    if (offer && Number(offer.coupon_id) !== Number(saved.id)) await save({ ...offer, coupon_id: saved.id }, 'The pop-up uses this code');
    else await reloadOffer();
  };

  const remove = async () => {
    const isSure = await askFirst({
      title: `Remove ${chosen.size} from the newsletter?`, yes: 'Remove', isDanger: true,
      text: 'They get no more news from you. A welcome code they already have keeps working. They can join again themselves.'
    });
    if (!isSure) return;
    setIsBusy(true);
    try {
      const { removed } = await ask('POST', '/api/newsletter/remove', { ids: [...chosen] });
      toast({ title: `${removed} removed from the newsletter` });
      setChosen(new Set());
      await Promise.all([reload(), reloadOffer()]);
    } catch (problem) {
      showError('Not removed', problem);
    } finally {
      setIsBusy(false);
    }
  };
  /** Only people who asked for news: the others may not get it. */
  const download = async () => {
    setIsBusy(true);
    try {
      const all: Person[] = [];
      for (let next = 1; ; next += 1) {
        const { people, total }: People = await ask('GET', `/api/newsletter?only=newsletter&page=${next}&pageSize=1000`);
        all.push(...people);
        if (!people.length || all.length >= total) break;
      }
      downloadCsv('newsletter.csv', ['Email', 'Joined'], all.map((person) => [person.email, person.joined_at.slice(0, 10)]));
    } catch (problem) {
      showError('Not downloaded', problem);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Welcome Offer</h1>
          <p className="mt-1 text-sm text-muted-foreground">New customers join the newsletter or make an account, and get their own code by email</p>
        </div>
        {offer && (
          <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-2.5">
            <span className="text-sm font-medium">Pop-up in the shop</span>
            <StatusBadge tone={offer.is_running ? 'success' : offer.is_active ? 'warning' : 'neutral'}>{offer.is_running ? 'on' : offer.is_active ? 'coupon not active' : 'off'}</StatusBadge>
            <Switch aria-label="Pop-up in the shop" checked={offer.is_active} onCheckedChange={switchOffer} />
          </div>
        )}
      </div>

      {!offer ? (offerError ? <p role="alert" className="rounded-lg border border-border bg-card p-5 text-sm">This could not be loaded: {offerError}</p> : <Skeleton className="h-96 w-full" />) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-5">
            <dl className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-card">
              {[['Newsletter', offer.totals.subscribers], ['Codes given', offer.totals.codes], ['Codes used', offer.totals.used]].map(([label, count]) => (
                <div key={label} className="px-4 py-3.5">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{count}</dd>
                </div>
              ))}
            </dl>

            <section aria-label="Coupon" className="rounded-lg border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold">Coupon</h2>
                {coupon && (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setCodeDraft(draftOf(coupon))}><Pencil /> Edit coupon</Button>
                    <Button variant="outline" size="sm" onClick={() => setIsPicking(true)}><TicketPercent /> Change coupon</Button>
                  </div>
                )}
              </div>
              {coupon ? (
                <>
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="break-all text-lg font-semibold text-foreground">{coupon.code}</span>
                    <span className="text-lg tabular-nums text-foreground">{valueOf(coupon.discount_type, coupon.discount_value)} off</span>
                    <StatusBadge>{stateOf(coupon)}</StatusBadge>
                  </div>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {[validityOf(coupon), ...rulesOf(coupon, nameOf)].map((rule) => <li key={rule} className="rounded-md border border-border bg-muted px-2 py-1 text-xs text-foreground">{rule}</li>)}
                  </ul>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Each new customer gets a personal copy that only works with their own email address.{coupon.is_personal ? '' : ` ${coupon.code} itself keeps working for everyone who knows it.`}
                  </p>
                </>
              ) : (
                <div className="mt-3 rounded-lg border border-dashed border-border px-4 py-6 text-center">
                  <p className="text-sm text-muted-foreground">Choose the discount that new customers get.</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Button onClick={() => setIsPicking(true)}><TicketPercent /> Choose a coupon</Button>
                    <Button variant="outline" onClick={() => setCodeDraft(newWelcomeCoupon())}><Plus /> Make a new coupon</Button>
                  </div>
                </div>
              )}
            </section>

            <section aria-label="Text" className="flex-1 rounded-lg border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold">Text</h2>
                <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}><Pencil /> Edit text</Button>
              </div>
              <p className="mt-3 break-words text-sm font-medium">{offer.title}</p>
              <p className="mt-1 break-words text-sm text-muted-foreground">{offer.message || 'No extra text.'}</p>
            </section>
          </div>
          <PopupExample title={offer.title} message={offer.message} shown={offer.shown} />
        </div>
      )}

      <section aria-label="Subscribers" className="overflow-hidden rounded-lg border border-border bg-card">
        {chosen.size > 0 ? (
          <div role="region" aria-label="Chosen subscribers" className="flex flex-wrap items-center gap-2 border-b border-border bg-secondary p-3 text-sm">
            <span className="mr-2 font-medium">{chosen.size} selected</span>
            <Button size="sm" variant="outline" className="text-destructive" disabled={isBusy} onClick={remove}>Remove from newsletter</Button>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setChosen(new Set())}>Cancel</Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
            <div className="relative min-w-52 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input aria-label="Search by email" placeholder="Search by email..." value={search} onChange={(event) => lookFor(() => setSearch(event.target.value))} className="pl-9" />
            </div>
            <Select value={only} onValueChange={(value) => lookFor(() => setOnly(value))}>
              <SelectTrigger aria-label="Who" className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Everyone</SelectItem>
                <SelectItem value="newsletter">Newsletter only</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" className="ml-auto" disabled={isBusy || !list.total} onClick={download}><Download /> Download newsletter list</Button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead>
              <tr className="border-b border-border bg-muted text-left text-xs text-muted-foreground [&>th]:px-4 [&>th]:py-2.5 [&>th]:font-medium">
                <th className="w-10"><Checkbox aria-label="Select this page" checked={isPageChosen} disabled={!onPage.length} onCheckedChange={(isOn) => tick(onPage, isOn === true)} /></th>
                <th>Email</th><th>Joined</th><th>Came from</th><th>Newsletter</th><th>Welcome code</th><th>Code status</th>
              </tr>
            </thead>
            <tbody>
              <TableState columns={7} rows={4} isLoading={isLoading} error={error} isEmpty={list.people.length === 0} empty="Nobody yet." onRetry={reload} />
              {list.people.map((person) => {
                const state = codeState(person);
                return (
                  <tr key={person.email} className="border-b border-border last:border-0 hover:bg-muted [&>td]:px-4 [&>td]:py-2.5">
                    <td>{person.subscriber_id && <Checkbox aria-label={`Select ${person.email}`} checked={chosen.has(person.subscriber_id)} onCheckedChange={(isOn) => tick([person.subscriber_id!], isOn === true)} />}</td>
                    <td className="font-medium text-foreground">{person.email}</td>
                    <td className="text-muted-foreground">{date(person.joined_at)}</td>
                    <td className="text-muted-foreground">{person.source === 'account' ? 'New account' : 'Pop-up'}</td>
                    <td className="text-muted-foreground">{person.subscriber_id ? 'Yes' : 'No'}</td>
                    <td className="tabular-nums">{person.code ?? '–'}{person.expires_at && state !== 'used' && <span className="block text-xs text-muted-foreground">until {date(person.expires_at)}</span>}</td>
                    <td>{state ? <StatusBadge tone={TONES[state]}>{state}</StatusBadge> : '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pager page={page} pageSize={PAGE_SIZE} total={list.total} onPage={(next) => { setPage(next); setChosen(new Set()); }} />
      </section>

      {isEditing && offer && <OfferDialog offer={offer} onClose={() => setIsEditing(false)} onSave={save} />}
      {isPicking && offer && (
        <CouponPicker
          coupons={coupons} chosenId={offer.coupon_id} nameOf={nameOf} onClose={() => setIsPicking(false)} onUse={attach}
          onNew={() => { setIsPicking(false); setCodeDraft(newWelcomeCoupon()); }}
        />
      )}
      {codeDraft && <CouponDialog key={codeDraft.id ?? 'new'} start={codeDraft} onClose={() => setCodeDraft(null)} onDone={codeSaved} />}
    </div>
  );
}
