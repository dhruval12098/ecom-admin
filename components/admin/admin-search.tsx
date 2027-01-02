'use client';

import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { pickOften, toFeatureRows, type Found, type FoundGroup } from '@/lib/admin-search';
import { isOwnerPage, useIsOwner } from '@/lib/admin-role';
import { findIn, markFound, type Row } from '@/lib/find';
import type { ListProduct } from '@/lib/product-list';
import { useApi, useSettled } from '@/lib/use-api';
import { cn } from '@/lib/utils';

type Category = { id: number; name: string; subcategories: { id: number; name: string }[] };
type Named = { id: number; name: string };
type Customer = { id: number; full_name: string | null; email: string | null; phone: string | null };
type Coupon = { id: number; code: string; status: string | null };
type Order = { id: number; order_code?: string | null; order_number?: string | null; customer_name: string | null; status: string | null };
type Data<T> = { data?: T | null };
const LEAST = 2;
const MOST = 5;

const row = (item: Found, more = ''): Row<Found> => ({ item, label: item.label, more });
const from = <T,>({ data }: Data<T[]>, toRow: (one: T) => Row<Found>) => (data ?? []).map(toRow);

/** Everything of the shop that fits what is typed. The lists are only loaded once somebody searches. */
const useFound = (text: string): { groups: FoundGroup[]; isLoading: boolean; isClosest: boolean } => {
  const isOwner = useIsOwner();
  const isOn = text.length >= LEAST;
  // "order 123" and "#123" are about number 123.
  const orderText = text.replace(/^(orders?\b|#)\s*#?\s*(?=\S)/i, '');
  const settled = useSettled(orderText);
  const list = (path: string) => (isOn ? path : null);
  const orders = useApi<Order[]>(settled.length >= LEAST && isOn ? `/api/orders?page=1&pageSize=5&search=${encodeURIComponent(settled)}` : null);
  const products = useApi<ListProduct[]>(list('/api/products/list'));
  const categories = useApi<Category[]>(list('/api/categories/tree'));
  const meals = useApi<Named[]>(list('/api/special-products'));
  const mealGroups = useApi<Named[]>(list('/api/special-categories'));
  const customers = useApi<Customer[]>(list('/api/customers'));
  const coupons = useApi<Coupon[]>(list('/api/coupons'));

  // Prepared once, so that typing stays quick with thousands of customers.
  const lists = useMemo(() => [
    { name: 'Pages and actions', rows: toFeatureRows(isOwner, (href) => isOwner || !isOwnerPage(href)) },
    { name: 'Products', rows: from(products, ({ id, name, sku }) => row({ key: `product ${id}`, label: name, note: sku || '', href: `/admin/products/edit/${id}` }, `${sku || ''} #${id}`)) },
    { name: 'Meals', rows: from(meals, ({ id, name }) => row({ key: `meal ${id}`, label: name, note: 'Special product', href: `/admin/special-products/edit/${id}` })) },
    {
      name: 'Categories',
      rows: [
        ...from(categories, ({ id, name }) => row({ key: `category ${id}`, label: name, note: 'Category', href: `/admin/categories/${id}` })),
        ...(categories.data ?? []).flatMap((parent) => parent.subcategories.map(({ id, name }) => row({ key: `sub ${id}`, label: name, note: `In ${parent.name}`, href: `/admin/subcategories?search=${encodeURIComponent(name.trim())}` }))),
        ...from(mealGroups, ({ id, name }) => row({ key: `special ${id}`, label: name, note: 'Special category', href: `/admin/special-categories/${id}` }))
      ]
    },
    {
      name: 'Customers',
      rows: from(customers, ({ id, full_name: name, email, phone }) => {
        const digits = (phone || '').replace(/\D/g, '');
        // Also as people write it at home: 0470... for +32 470...
        return row({ key: `customer ${id}`, label: name || email || `Customer ${id}`, note: name ? email || '' : '', href: `/admin/customers/${id}` }, `${email || ''} ${digits} ${digits.replace(/^(00)?32/, '0')}`);
      })
    },
    { name: 'Coupons', rows: from(coupons, ({ id, code, status }) => row({ key: `coupon ${id}`, label: code, note: status || '', href: `/admin/coupons/edit/${id}` }, 'coupon')) }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the answers themselves, not the objects around them
  ], [isOwner, products.data, meals.data, categories.data, mealGroups.data, customers.data, coupons.data]);

  const isLoading = isOn && (settled !== orderText || [orders, products, categories, meals, mealGroups, customers, coupons].some((one) => one.isLoading));
  // An answer for an earlier text is not shown under a newer one.
  const foundOrders = isOn && settled === orderText ? orders.data ?? [] : [];
  const mayGuess = !isLoading && foundOrders.length === 0;
  const result = useMemo(() => findIn(lists.map(({ rows }) => rows), isOn ? text : '', mayGuess), [lists, text, isOn, mayGuess]);
  if (!isOn) return { groups: [], isLoading: false, isClosest: false };

  const groups = [
    ...lists.map(({ name }, index) => ({ name, found: result.lists[index].found.slice(0, MOST), best: result.lists[index].best })),
    {
      name: 'Orders',
      found: foundOrders.map((order): Found => ({
        key: `order ${order.id}`, label: `Order ${order.order_code || order.order_number || order.id}`, note: [order.customer_name, order.status].filter(Boolean).join(' · '), href: `/admin/orders/${order.id}`
      })),
      // Asked for by name or number: on top.
      best: orderText === text ? 9 : 99
    }
  ];
  // The list with the best answer first.
  return { groups: groups.filter(({ found }) => found.length > 0).sort((a, b) => b.best - a.best), isLoading, isClosest: result.isClosest };
};

/** The search in the top bar: pages, actions, orders, products, customers and the rest. Ctrl+K goes to it from anywhere. */
export function AdminSearch() {
  const router = useRouter();
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [marked, setMarked] = useState('');
  const text = typed.trim();
  // Only in this tab: nothing about customers is kept in the browser.
  const [recent, setRecent] = useState<Found[]>([]);
  const isOwner = useIsOwner();
  const { groups: foundGroups, isLoading, isClosest } = useFound(isOpen ? text : '');
  const isSearching = text.length >= LEAST;
  const isShown = isOpen && (isSearching || !text);
  const groups: FoundGroup[] = isSearching ? foundGroups : [
    { name: 'Opened before', found: recent },
    { name: 'Often used', found: pickOften(toFeatureRows(isOwner, (href) => isOwner || !isOwnerPage(href))).filter(({ key }) => !recent.some((one) => one.key === key)) }
  ].filter(({ found }) => found.length > 0);
  const all: Found[] = [
    ...groups.flatMap(({ found }) => found),
    ...(isSearching ? [{ key: 'orders', label: `Search all orders for "${text}"`, note: '', href: `/admin/orders?search=${encodeURIComponent(text)}` }] : [])
  ];
  // By name, not by place: results that arrive later do not move the mark to another line.
  const at = Math.max(0, all.findIndex(({ key }) => key === marked));

  useEffect(() => {
    const focus = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener('keydown', focus);
    return () => window.removeEventListener('keydown', focus);
  }, []);

  useEffect(() => {
    if (isShown) document.getElementById(`search-${at}`)?.scrollIntoView({ block: 'nearest' });
  }, [at, isShown]);

  const go = (chosen: Found) => {
    if (chosen.key !== 'orders') setRecent([chosen, ...recent.filter(({ key }) => key !== chosen.key)].slice(0, 5));
    setIsOpen(false);
    setTyped('');
    inputRef.current?.blur();
    router.push(chosen.href);
  };
  const press = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (!isShown || !all.length) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      setMarked(all[(at + step + all.length) % all.length].key);
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      go(all[at]);
    }
  };

  const line = (item: Found, index: number) => (
    <div
      key={item.key}
      id={`search-${index}`}
      role="option"
      aria-selected={index === at}
      onMouseMove={() => index !== at && setMarked(item.key)}
      // Before the field loses the focus, which closes the list.
      onMouseDown={(event) => { event.preventDefault(); go(item); }}
      className={cn('flex cursor-pointer items-baseline gap-3 rounded-md px-2.5 py-1.5 text-[13px]', index === at && 'bg-accent text-accent-foreground')}
    >
      <span className="min-w-0 truncate font-medium">
        {item.key === 'orders' ? item.label : markFound(item.label, isSearching ? text : '').map((part, place) => (part.isHit ? <mark key={place} className="bg-transparent text-primary underline decoration-primary/40 underline-offset-2">{part.text}</mark> : part.text))}
      </span>
      {item.note && <span className="ml-auto max-w-[45%] shrink-0 truncate text-xs text-muted-foreground">{item.note}</span>}
    </div>
  );

  let count = 0;
  return (
    <div ref={boxRef} role="search" className="relative mr-auto min-w-0 max-w-md flex-1" onBlur={(event) => !boxRef.current?.contains(event.relatedTarget) && setIsOpen(false)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label="Search the admin"
        aria-expanded={isShown}
        aria-controls="search-results"
        aria-autocomplete="list"
        aria-activedescendant={isShown ? `search-${at}` : undefined}
        autoComplete="off"
        placeholder="Search everything..."
        title="Pages, orders, products, customers and more (Ctrl+K)"
        value={typed}
        onFocus={() => setIsOpen(true)}
        onClick={() => setIsOpen(true)}
        onChange={(event) => { setTyped(event.target.value); setMarked(''); setIsOpen(true); }}
        onKeyDown={press}
        className="w-full rounded-md border border-border bg-background py-2 pl-9 pr-4 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30"
      />
      {isShown && (
        <div className="admin-scrollbar fixed inset-x-3 top-15 z-50 max-h-[70dvh] overflow-y-auto rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-lg sm:absolute sm:inset-x-auto sm:left-0 sm:top-full sm:mt-1.5 sm:w-[28rem]">
          {isClosest && <p className="px-2.5 pb-1 pt-1.5 text-xs text-muted-foreground">Nothing fits exactly. These come closest.</p>}
          <div id="search-results" role="listbox" aria-label="Search results">
            {groups.map(({ name, found }) => (
              <div key={name} role="group" aria-label={name} className="pb-1.5">
                <div className="px-2.5 pb-1 pt-1.5 text-xs text-muted-foreground" aria-hidden>{name}</div>
                {found.map((item) => line(item, count++))}
              </div>
            ))}
            {isSearching && <div className={cn(groups.length > 0 && 'border-t border-border pt-1.5')}>{line(all[all.length - 1], all.length - 1)}</div>}
          </div>
          <p role="status" className="px-2.5 py-1 text-xs text-muted-foreground">{!isSearching ? '' : isLoading ? 'Searching...' : groups.length === 0 ? 'Nothing else found.' : ''}</p>
        </div>
      )}
    </div>
  );
}
