'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PictureField } from '@/app/admin/content/_components/picture-field';
import { TableState } from '@/components/admin/table-state';
import { Thumb } from '@/components/admin/thumb';
import { askFirst } from '@/components/ui/ask-first';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';
import { readApi } from '@/lib/api-client';
import type { ListProduct } from '@/lib/product-list';
import { showError } from '@/lib/show-error';
import { slugify } from '@/lib/slugify';
import { useApi } from '@/lib/use-api';

type Category = { id: number; name: string; subcategories: { id: number; name: string; slug: string; image: string | null }[] };
type Draft = { id?: number; categoryId: string; name: string; slug: string; imageUrl: string };
const NO_CATEGORIES: Category[] = [];
const NO_PRODUCTS: ListProduct[] = [];

/** All subcategories of all categories in one list. */
export default function SubcategoriesPage() {
  const asked = useSearchParams().get('search') || '';
  const { data: categories = NO_CATEGORIES, error, isLoading, reload } = useApi<Category[]>('/api/categories/tree');
  const { data: products = NO_PRODUCTS, isLoading: isCounting } = useApi<ListProduct[]>('/api/products/list');
  const [search, setSearch] = useState(asked);
  const [shownAsked, setShownAsked] = useState(asked);
  const [category, setCategory] = useState('all');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  // The search in the top bar also works while this page is open.
  if (asked !== shownAsked) {
    setShownAsked(asked);
    setSearch(asked);
    setCategory('all');
  }

  const all = categories.flatMap((parent) => parent.subcategories.map((sub) => ({ ...sub, parent })));
  const words = search.trim().toLowerCase();
  const shown = all.filter(({ name, parent }) => (category === 'all' || String(parent.id) === category) && `${name} ${parent.name}`.toLowerCase().includes(words));
  const countOf = (id: number) => products.filter((product) => product.subcategory_id === id).length;
  const change = (changes: Partial<Draft>) => setDraft((old) => old && { ...old, ...changes });

  const save = async () => {
    if (!draft) return;
    const name = draft.name.trim();
    if (!draft.categoryId) return showError('Something is missing', 'Choose a category.');
    if (!name) return showError('Something is missing', 'Fill in the name.');
    setIsBusy(true);
    try {
      const body = { categoryId: Number(draft.categoryId), name, slug: slugify(draft.slug || name), imageUrl: draft.imageUrl || null };
      await readApi(`/api/subcategories${draft.id ? `/${draft.id}` : ''}`, draft.id ? 'PUT' : 'POST', body);
      toast({ title: draft.id ? 'Subcategory saved' : 'Subcategory added' });
      setDraft(null);
      await reload();
    } catch (problem) {
      showError('The subcategory was not saved', problem);
    } finally {
      setIsBusy(false);
    }
  };

  const remove = async ({ id, name }: { id: number; name: string }) => {
    const isSure = await askFirst({ title: `Delete ${name}?`, yes: 'Delete', isDanger: true, text: 'Only a subcategory without products can be deleted. This cannot be undone.' });
    if (!isSure) return;
    setIsBusy(true);
    try {
      await readApi(`/api/subcategories/${id}`, 'DELETE');
      toast({ title: 'Subcategory deleted' });
      await reload();
    } catch (problem) {
      showError('The subcategory was not deleted', problem);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Subcategories</h1>
          <p className="mt-1 text-sm text-muted-foreground">The groups inside each category</p>
        </div>
        <Button onClick={() => setDraft({ categoryId: category === 'all' ? '' : category, name: '', slug: '', imageUrl: '' })}><Plus /> Add Subcategory</Button>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
          <div className="relative min-w-52 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input aria-label="Search subcategories" placeholder="Search..." value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger aria-label="Show category" className="w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map(({ id, name }) => <SelectItem key={id} value={String(id)}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
          <span className="ml-auto text-[13px] tabular-nums text-muted-foreground">{shown.length} of {all.length}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="border-b border-border bg-muted text-left text-xs text-muted-foreground [&>th]:px-4 [&>th]:py-2.5 [&>th]:font-medium">
                <th>Subcategory</th><th>Category</th><th className="text-right">Products</th><th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <TableState columns={4} isLoading={isLoading} error={error} isEmpty={shown.length === 0} empty="No subcategories found." onRetry={reload} />
              {shown.map(({ parent, ...sub }) => (
                <tr key={sub.id} className="border-b border-border last:border-0 hover:bg-muted [&>td]:px-4 [&>td]:py-2.5">
                  <td>
                    <div className="flex items-center gap-3">
                      <Thumb src={sub.image} />
                      <div className="min-w-0"><div className="font-medium text-foreground">{sub.name}</div><div className="text-xs text-muted-foreground">/{sub.slug}</div></div>
                    </div>
                  </td>
                  <td className="text-muted-foreground">{parent.name}</td>
                  <td className="text-right tabular-nums">{isCounting ? '…' : countOf(sub.id)}</td>
                  <td>
                    <div className="flex justify-end gap-0.5">
                      <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-foreground" aria-label={`Edit ${sub.name}`} disabled={isBusy} onClick={() => setDraft({ id: sub.id, categoryId: String(parent.id), name: sub.name, slug: sub.slug, imageUrl: sub.image || '' })}><Pencil /></Button>
                      <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" aria-label={`Delete ${sub.name}`} disabled={isBusy} onClick={() => remove(sub)}><Trash2 /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={draft !== null} onOpenChange={(isOpen) => !isOpen && !isBusy && setDraft(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>{draft?.id ? 'Edit subcategory' : 'Add subcategory'}</DialogTitle></DialogHeader>
          {draft && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="sub-category">Category</Label>
                {/* Another category would change the address of all its products, so that is not done here by accident. */}
                <Select value={draft.categoryId} onValueChange={(categoryId) => change({ categoryId })} disabled={Boolean(draft.id)}>
                  <SelectTrigger id="sub-category" className="w-full"><SelectValue placeholder="Choose a category" /></SelectTrigger>
                  <SelectContent>{categories.map(({ id, name }) => <SelectItem key={id} value={String(id)}>{name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label htmlFor="sub-name">Name</Label><Input id="sub-name" value={draft.name} onChange={(event) => change({ name: event.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="sub-slug">Slug (optional)</Label><Input id="sub-slug" value={draft.slug} onChange={(event) => change({ slug: event.target.value })} /></div>
              <PictureField id="sub-picture" label="Picture" folder="subcategories" value={draft.imageUrl} onChange={(imageUrl) => change({ imageUrl })} onBusy={setIsBusy} />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={isBusy}>Cancel</Button>
            <Button onClick={save} disabled={isBusy}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
