'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { EyeOff, Globe, Plus, Search } from 'lucide-react';
import { Pager } from '@/components/admin/pager';
import { StockDialog } from '@/components/admin/stock-dialog';
import { StatusBadge } from '@/components/admin/status-badge';
import { TableState } from '@/components/admin/table-state';
import { Thumb } from '@/components/admin/thumb';
import { Button } from '@/components/ui/button';
import { askFirst } from '@/components/ui/ask-first';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { API_BASE_URL, apiFetch } from '@/lib/api-client';
import { formatCurrency } from '@/lib/currency';
import { filterProducts, isPublished, NO_FILTERS, placeOf, stockLevel, type CategoryNode, type ListProduct, type ProductFilters } from '@/lib/product-list';
import { showError } from '@/lib/show-error';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { ProductActions } from './_components/product-actions';

const PAGE_SIZE = 35;
/** The backend changes at most this many products in one request. */
const MOST_AT_ONCE = 200;
const NO_PRODUCTS: ListProduct[] = [];
const NO_CATEGORIES: CategoryNode[] = [];
const STATUSES = [['all', 'All'], ['active', 'Published'], ['inactive', 'Draft']] as const;

// Coming back from a product, the list is where you left it.
let left = { filters: NO_FILTERS, page: 1 };
const leave = (view: typeof left) => { left = view; };

type Answer = { changed: number[]; withoutPrice: { id: number; name: string }[]; hiddenCategories: string[] };

const send = async (path: string, init: RequestInit) => {
  const response = await apiFetch(`${API_BASE_URL}${path}`, init);
  const result = await response.json();
  if (!result.success) throw new Error(result.error || 'The server refused this.');
  return result.data;
};

const inOne = (text: string, count: number) => `${count} ${text}${count === 1 ? '' : 's'}`;

export default function ProductsPage() {
  const { toast } = useToast();
  const { data: products = NO_PRODUCTS, error, isLoading, reload, setData } = useApi<ListProduct[]>('/api/products/list');
  const { data: categories = NO_CATEGORIES } = useApi<CategoryNode[]>('/api/categories/tree');
  const [view, setView] = useState(left);
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [isBusy, setIsBusy] = useState(false);

  const show = (next: typeof left) => {
    leave(next);
    setView(next);
  };
  // Another filter starts at page 1 with nothing ticked, so a hidden product is never changed by accident.
  const filter = (change: Partial<ProductFilters>) => {
    show({ filters: { ...view.filters, ...change }, page: 1 });
    setChosen(new Set());
  };

  const { filters } = view;
  const places = useMemo(() => placeOf(categories), [categories]);
  const found = useMemo(() => filterProducts(products, filters, places), [products, filters, places]);
  const published = useMemo(() => products.filter(isPublished).length, [products]);
  const counts = { all: products.length, active: published, inactive: products.length - published };
  const page = Math.min(view.page, Math.max(1, Math.ceil(found.length / PAGE_SIZE)));
  const rows = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const isPageChosen = rows.length > 0 && rows.every(({ id }) => chosen.has(id));
  const isFiltered = filters !== NO_FILTERS && JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

  const tick = (ids: number[], on: boolean) => {
    const next = new Set(chosen);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    setChosen(next);
  };

  const publish = async (ids: number[], on: boolean) => {
    const status = on ? 'active' : 'inactive';
    setIsBusy(true);
    const total: Answer = { changed: [], withoutPrice: [], hiddenCategories: [] };
    try {
      for (let from = 0; from < ids.length; from += MOST_AT_ONCE) {
        const body = JSON.stringify({ ids: ids.slice(from, from + MOST_AT_ONCE), status });
        const answer: Answer = await send('/api/products/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
        total.changed.push(...answer.changed);
        total.withoutPrice.push(...answer.withoutPrice);
        total.hiddenCategories = [...new Set([...total.hiddenCategories, ...answer.hiddenCategories])];
      }
      const notes = [
        total.withoutPrice.length > 0 && `Still a draft because there is no price: ${total.withoutPrice.slice(0, 3).map(({ name }) => name).join(', ')}${total.withoutPrice.length > 3 ? ` and ${total.withoutPrice.length - 3} more` : ''}.`,
        total.hiddenCategories.length > 0 && `Visitors do not see these yet, because the category is hidden: ${total.hiddenCategories.join(', ')}.`
      ].filter(Boolean).join(' ');
      toast({
        title: `${inOne('product', total.changed.length)} ${on ? 'published' : 'moved to draft'}`,
        description: notes || undefined,
        variant: total.changed.length ? 'default' : 'destructive'
      });
      setChosen(new Set());
    } catch (problem) {
      showError('Not changed', problem);
    } finally {
      const changed = new Set(total.changed);
      setData((list) => list.map((product) => (changed.has(product.id) ? { ...product, status } : product)));
      setIsBusy(false);
      reload();
    }
  };

  const remove = async (id: number) => {
    setIsBusy(true);
    try {
      await send(`/api/products/${id}`, { method: 'DELETE' });
      setData((list) => list.filter((product) => product.id !== id));
      tick([id], false);
      toast({ title: 'Deleted', description: 'Product removed successfully.' });
    } catch (problem) {
      showError('Delete failed', problem);
    } finally {
      setIsBusy(false);
    }
  };

  const ids = [...chosen];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground">Only published products are in the shop. Drafts are for you to finish.</p>
        </div>
        <Button asChild><Link href="/admin/products/add"><Plus /> Add Product</Link></Button>
      </div>

      <div className="flex gap-1 border-b border-border" role="group" aria-label="Status">
        {STATUSES.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filters.status === key}
            onClick={() => filter({ status: key })}
            className={cn(
              '-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
              filters.status === key ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {label}
            <span className="rounded-full bg-secondary px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{isLoading ? '–' : counts[key]}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search by name, SKU, category, or ID..."
            value={filters.search}
            onChange={(event) => filter({ search: event.target.value })}
            className="h-9 w-full rounded-md border border-border bg-card pl-9 pr-3 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        <Filter label="Category" value={filters.category} onChange={(category) => filter({ category })} options={[['all', 'All categories'], ...categories.map(({ id, name }): [string, string] => [String(id), name])]} />
        <Filter label="Stock" value={filters.stock} onChange={(stock) => filter({ stock: stock as ProductFilters['stock'] })} options={[['any', 'Any stock'], ['in', 'In stock'], ['low', 'Low stock'], ['out', 'Out of stock']]} />
        <Filter label="Missing" value={filters.missing} onChange={(missing) => filter({ missing: missing as ProductFilters['missing'] })} options={[['none', 'Price and picture'], ['price', 'No price'], ['picture', 'No picture']]} />
        {isFiltered && <Button variant="ghost" size="sm" onClick={() => filter(NO_FILTERS)}>Clear</Button>}
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {chosen.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-secondary px-4 py-2 text-sm" role="region" aria-label="Chosen products">
            <span className="mr-2 font-medium">{chosen.size} selected</span>
            <ConfirmDialog
              title={`Publish ${inOne('product', chosen.size)}?`}
              description="Visitors can see and buy them at once. Products without a price stay a draft."
              confirmText="Publish"
              onConfirm={() => publish(ids, true)}
              trigger={<Button size="sm" disabled={isBusy}><Globe /> Publish</Button>}
            />
            <ConfirmDialog
              title={`Move ${inOne('product', chosen.size)} to draft?`}
              description="Visitors no longer see them. Nothing is deleted."
              confirmText="Move to draft"
              onConfirm={() => publish(ids, false)}
              trigger={<Button size="sm" variant="outline" disabled={isBusy}><EyeOff /> Move to draft</Button>}
            />
            <StockDialog ids={ids} disabled={isBusy} onDone={() => { setChosen(new Set()); reload(); }} />
            {isPageChosen && chosen.size < found.length && (
              <Button size="sm" variant="ghost" onClick={() => tick(found.map(({ id }) => id), true)}>Select all {found.length}</Button>
            )}
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setChosen(new Set())}>Cancel</Button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[13px]">
            <thead>
              <tr className="border-b border-border bg-muted text-left text-xs text-muted-foreground [&>th]:px-3 [&>th]:py-2.5 [&>th]:font-medium">
                <th className="w-10 !pl-4">
                  <Checkbox aria-label="Select this page" checked={isPageChosen} disabled={!rows.length} onCheckedChange={(on) => tick(rows.map(({ id }) => id), on === true)} />
                </th>
                <th>Product</th>
                <th>Category</th>
                <th className="text-right">Price</th>
                <th>Stock</th>
                <th>Shipping</th>
                <th>Status</th>
                <th className="!pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={cn(isBusy && 'opacity-60')}>
              <TableState
                columns={8}
                rows={12}
                isLoading={isLoading}
                error={error}
                isEmpty={found.length === 0}
                empty={isFiltered ? 'No product fits this search. Clear the filters to see all products.' : 'No products yet. Add the first one.'}
                onRetry={reload}
              />
              {rows.map((product) => {
                const place = places.get(product.subcategory_id);
                const level = stockLevel(product);
                return (
                  <tr key={product.id} className={cn('border-b border-border last:border-0 hover:bg-muted [&>td]:px-3 [&>td]:py-2', chosen.has(product.id) && 'bg-muted')}>
                    <td className="!pl-4">
                      <Checkbox aria-label={`Select ${product.name}`} checked={chosen.has(product.id)} onCheckedChange={(on) => tick([product.id], on === true)} />
                    </td>
                    <td className="max-w-80">
                      <Link href={`/admin/products/edit/${product.id}`} className="flex items-center gap-3">
                        <Thumb src={product.image_url} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-foreground" title={product.name}>{product.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {[product.sku, product.variants > 0 && inOne('variant', product.variants)].filter(Boolean).join(' · ') || `ID ${product.id}`}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="max-w-48 text-muted-foreground"><span className="block truncate" title={place && `${place.category.name} › ${place.subcategory}`}>{place?.subcategory || '–'}</span></td>
                    <td className="whitespace-nowrap text-right tabular-nums">
                      {Number(product.price) > 0 ? formatCurrency(Number(product.price)) : <span className="text-muted-foreground">No price</span>}
                    </td>
                    <td className="whitespace-nowrap">
                      {level === 'in' ? <span className="tabular-nums text-foreground">{product.stock} in stock</span> : <StatusBadge>{level === 'out' ? 'Out of stock' : `Low stock`}</StatusBadge>}
                      {level === 'low' && <span className="ml-1.5 tabular-nums text-muted-foreground">{product.stock}</span>}
                    </td>
                    <td className="text-muted-foreground">{String(product.shipping_method || '').toLowerCase() === 'free' ? 'Free' : 'Standard'}</td>
                    <td><StatusBadge>{isPublished(product) ? 'Published' : 'Draft'}</StatusBadge></td>
                    <td className="!pr-3">
                      <ProductActions
                        id={product.id}
                        name={product.name}
                        isPublished={isPublished(product)}
                        isBusy={isBusy}
                        onDelete={() => remove(product.id)}
                        onPublish={async (on) => {
                          const isSure = await askFirst(on
                            ? { title: `Publish ${product.name}?`, text: `Customers can see and buy it at once${Number(product.price) > 0 ? ` for ${formatCurrency(Number(product.price))}` : ''}.`, yes: 'Publish' }
                            : { title: `Move ${product.name} to draft?`, text: 'Customers no longer see it.', yes: 'Move to draft' });
                          if (isSure) publish([product.id], on);
                        }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pager page={page} pageSize={PAGE_SIZE} total={found.length} onPage={(next) => { show({ ...view, page: next }); window.scrollTo({ top: 0 }); }} />
      </div>
    </div>
  );
}

function Filter({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (value: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="w-40 border-border bg-card"><SelectValue /></SelectTrigger>
      <SelectContent>{options.map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}</SelectContent>
    </Select>
  );
}
