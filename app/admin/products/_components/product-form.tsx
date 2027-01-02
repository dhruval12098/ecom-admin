'use client';

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { StatusBadge } from '@/components/admin/status-badge';
import { VatRateSelect } from '@/components/admin/vat-rate-select';
import { askFirst } from '@/components/ui/ask-first';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/currency';
import type { CategoryNode } from '@/lib/product-list';
import { showError } from '@/lib/show-error';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { includedVat, rateName, useVatRates, type VatRate } from '@/lib/vat';
import { mainOf, oldPrice, saveProduct, type ProductForm as Form, type Saved } from './product-data';
import { ProductReview } from './product-review';
import { ProductPictures } from './product-pictures';
import { ProductVariants } from './product-variants';

const NO_CATEGORIES: CategoryNode[] = [];

export function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <h2 tabIndex={-1} className="text-sm font-semibold text-foreground outline-none">{title}</h2>
      {hint && <p className="mt-1 text-[13px] text-muted-foreground">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export function Field({ label, hint, className, children }: { label: string; hint?: ReactNode; className?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-foreground">{label}</label>
      {children(id)}
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

const STEPS = ['Details', 'Pictures', 'Price & stock', 'Review & publish'] as const;
const LAST = STEPS.length - 1;

/** What is still needed, and on which step it is filled in. */
const missingIn = (form: Form) => {
  const price = Number(form.hasVariants && form.variants.length ? mainOf(form).price : form.price);
  return [
    !form.name.trim() && { step: 0, text: 'a name' },
    !form.subcategory && { step: 0, text: 'a subcategory' },
    form.status === 'active' && !(price > 0) && { step: 2, text: 'a price' }
  ].filter((item) => item !== false);
};

/** What customers will notice of this save. Nothing for a product that is and stays hidden. */
const visibleChanges = (before: Form, after: Form, isNew: boolean, rateOf: (id: string) => VatRate | undefined) => {
  const isShown = after.status === 'active';
  if (!isShown && (isNew || before.status !== 'active')) return [];
  if (!isShown) return ['Customers no longer see it.'];
  const priceOf = (form: Form) => Number(form.hasVariants && form.variants.length ? mainOf(form).price : form.price);
  const named = (variants: Form['variants']) => variants.map(({ name, price }) => `${name} ${formatCurrency(Number(price))}`).join(', ');
  const [old, now] = [priceOf(before), priceOf(after)];
  const [oldRate, rate] = [rateOf(before.vatRate), rateOf(after.vatRate)];
  if (isNew || before.status !== 'active') return ['Customers can see and buy it at once.', `Price: ${formatCurrency(now)}${rate ? `, including ${Number(rate.percentage)}% VAT` : ''}`];
  return [
    old !== now && `Price: ${formatCurrency(old)} → ${formatCurrency(now)}`,
    old === now && after.hasVariants && named(before.variants) !== named(after.variants) && `Variants: ${named(after.variants)}`,
    oldRate && rate && oldRate !== rate && `VAT: ${rateName(oldRate)} → ${rateName(rate)}`
  ].filter((line) => line !== false && line !== undefined);
};

/** Adding and changing a product: the same four steps, the same fields, the same rules. */
export function ProductForm({ start, known }: { start: Form; known: Saved }) {
  const isNew = !known.id;
  const { toast } = useToast();
  const router = useRouter();
  const [form, setForm] = useState(start);
  const [step, setStep] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const saved = useRef(known);
  const fields = useRef<HTMLDivElement>(null);
  const movedAt = useRef(0);
  const freeId = useId();
  const { data: categories = NO_CATEGORIES } = useApi<CategoryNode[]>('/api/categories/tree');
  const { rateOf } = useVatRates();
  const rate = rateOf(form.vatRate);

  const change = (part: Partial<Form>) => setForm((old) => ({ ...old, ...part }));
  const category = useMemo(() => categories.find(({ id }) => String(id) === form.category), [categories, form.category]);
  const hasPrices = form.variants.length > 0;
  const crossedOut = oldPrice(form.price, form.discount);
  const isBusy = isSaving || isUploading;

  // A new step starts at its top.
  useEffect(() => {
    if (!movedAt.current) return;
    window.scrollTo({ top: 0 });
    fields.current?.querySelector('h2')?.focus();
  }, [step]);

  const go = (to: number) => {
    // Going on, the browser first points at a field of this step that is empty or wrong.
    const wrong = to > step && [...(fields.current?.querySelectorAll<HTMLInputElement>('input, textarea, select') || [])].find((field) => !field.checkValidity());
    if (wrong && !wrong.getAttribute('aria-hidden')) {
      wrong.reportValidity();
      return;
    }
    // Asked for by itself: while no category is chosen the list is switched off, and the browser does not check it.
    if (step === 0 && to > 0 && !form.subcategory) {
      toast({ title: 'Choose a subcategory', description: 'A product needs a category and a subcategory.', variant: 'destructive' });
      return;
    }
    movedAt.current = Date.now();
    setStep(to);
  };

  const save = async (status: Form['status']) => {
    if (isBusy) return;
    const next = { ...form, status };
    const missing = missingIn(next);
    if (missing.length) {
      toast({ title: 'Not saved yet', description: `This product still needs ${missing.map(({ text }) => text).join(' and ')}.`, variant: 'destructive' });
      movedAt.current = Date.now();
      setStep(missing[0].step);
      return;
    }
    const changes = visibleChanges(start, next, isNew, rateOf);
    if (changes.length) {
      const isPublishing = status === 'active' && (isNew || start.status !== 'active');
      const isHiding = status !== 'active';
      const isSure = await askFirst({
        title: isPublishing ? `Publish ${next.name}?` : isHiding ? `Take ${next.name} out of the shop?` : `Change ${next.name} in the shop?`,
        changes, yes: isPublishing ? 'Publish' : isHiding ? 'Move to draft' : 'Save changes'
      });
      if (!isSure) return;
    }
    setIsSaving(true);
    try {
      await saveProduct(next, saved.current);
      toast({ title: 'Success', description: isNew ? 'Product created successfully.' : 'Product updated successfully.' });
      router.push('/admin/products');
    } catch (problem) {
      showError(isNew ? 'Failed to create product' : 'Failed to update product', problem);
      setIsSaving(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // The second half of a double click on "Next" is not a save.
    if (Date.now() - movedAt.current < 400) return;
    if (step < LAST) go(step + 1);
    else save(form.status);
  };

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-4xl">
      <div className="sticky top-16 z-20 -mx-4 -mt-4 mb-6 border-b border-border bg-background px-4 sm:-mx-6 sm:-mt-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-3 py-3">
          <Button aria-label="Back to products" variant="outline" size="icon" asChild><Link href="/admin/products"><ArrowLeft /></Link></Button>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">{isNew ? 'Add product' : form.name || 'Edit product'}</h1>
            {!isNew && <StatusBadge>{start.status === 'active' ? 'Published' : 'Draft'}</StatusBadge>}
          </div>
          {/* Always in view, so nobody has to scroll to go on or to save. */}
          <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-end">
            {step > 0 && <Button type="button" variant="ghost" onClick={() => go(step - 1)}>Back</Button>}
            {isNew && <Button type="button" variant="outline" disabled={isBusy} onClick={() => save('inactive')}>Save as draft</Button>}
            {!isNew && step < LAST && <Button type="button" variant="outline" disabled={isBusy} onClick={() => save(form.status)}>{isSaving ? 'Saving...' : 'Update Product'}</Button>}
            {step < LAST
              ? <Button key="next" type="submit">Next <ArrowRight /></Button>
              : <Button key="save" type="submit" disabled={isBusy}>{isSaving ? 'Saving...' : isNew ? 'Save Product' : 'Update Product'}</Button>}
          </div>
        </div>
        <ol className="flex gap-1 pb-3 sm:gap-2" aria-label="Steps">
          {STEPS.map((name, at) => {
            const isDone = at < step || (!isNew && at !== step);
            return (
              <li key={name} className="flex-1">
                <button
                  type="button"
                  aria-current={at === step ? 'step' : undefined}
                  // A new product goes forward one step at a time, so nothing is skipped.
                  disabled={isNew && at > step + 1}
                  onClick={() => at !== step && go(at)}
                  className={cn('flex w-full items-center gap-2 border-t-2 pt-2 text-left text-[13px] font-medium transition-colors', at === step ? 'border-primary text-foreground' : isDone ? 'border-primary/30 text-muted-foreground hover:text-foreground' : 'border-border text-muted-foreground')}
                >
                  <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold', at === step ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground')}>
                    {isDone && isNew ? <Check className="size-3" aria-hidden /> : at + 1}
                  </span>
                  <span className={cn(at !== step && 'max-sm:sr-only')}>{name}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div ref={fields} className="space-y-5">
        {step === 0 && (
          <>
            <Panel title="What is it?">
              <Field label="Product Name">
                {(id) => <Input id={id} value={form.name} onChange={(event) => change({ name: event.target.value })} placeholder="Basmati Rice 5 kg" required />}
              </Field>
              <Field label="Description" hint="What it is, what it tastes like, how to use it.">
                {(id) => <Textarea id={id} rows={5} className="min-h-28" value={form.description} onChange={(event) => change({ description: event.target.value })} />}
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Pack Size">{(id) => <Input id={id} value={form.weight} onChange={(event) => change({ weight: event.target.value })} placeholder="500 g" />}</Field>
                <Field label="Country of Origin">{(id) => <Input id={id} value={form.origin} onChange={(event) => change({ origin: event.target.value })} placeholder="India" />}</Field>
              </div>
            </Panel>
            <Panel title="Where does it belong?">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category">
                  {(id) => (
                    <Select value={form.category} onValueChange={(next) => next && change({ category: next, subcategory: '' })}>
                      <SelectTrigger id={id} className="w-full"><SelectValue placeholder="Select a category" /></SelectTrigger>
                      <SelectContent>{categories.map(({ id: key, name }) => <SelectItem key={key} value={String(key)}>{name}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                </Field>
                <Field label="Subcategory" hint={category && !category.subcategories.length ? 'This category has no subcategory yet. Add one under Categories.' : undefined}>
                  {(id) => (
                    <Select value={form.subcategory} onValueChange={(subcategory) => subcategory && change({ subcategory })} disabled={!category} required name="subcategory">
                      <SelectTrigger id={id} className="w-full"><SelectValue placeholder={category ? 'Select a subcategory' : 'Select a category first'} /></SelectTrigger>
                      <SelectContent>{(category?.subcategories || []).map(({ id: key, name }) => <SelectItem key={key} value={String(key)}>{name}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                </Field>
              </div>
            </Panel>
          </>
        )}

        {step === 1 && (
          <ProductPictures image={form.image} gallery={form.gallery} onImage={(image) => change({ image })} onGallery={(next) => setForm((old) => ({ ...old, gallery: next(old.gallery) }))} onBusy={setIsUploading} />
        )}

        {step === 2 && (
          <>
            <Panel title="What does it cost?" hint={hasPrices ? 'The price and stock come from the variants below. The main variant gives the price in lists.' : undefined}>
              {!hasPrices && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Base Price (€)" hint={rate && Number(form.price) > 0 ? `What the customer pays. It includes ${formatCurrency(includedVat(Number(form.price), Number(rate.percentage)))} VAT.` : 'What the customer pays, with VAT in it.'}>
                    {(id) => <Input id={id} type="number" min={0} step="0.01" value={form.price} onChange={(event) => change({ price: event.target.value })} placeholder="0.00" />}
                  </Field>
                  <Field label="Discount (%)" hint={crossedOut ? `Shown as ${formatCurrency(crossedOut)}, crossed out.` : 'Shows a higher price, crossed out.'}>
                    {(id) => <Input id={id} type="number" min={0} max={100} step="any" value={form.discount} onChange={(event) => change({ discount: event.target.value })} placeholder="0" />}
                  </Field>
                  <Field label="Stock Quantity" hint="How many you have now.">
                    {(id) => <Input id={id} type="number" min={0} step={1} value={form.stock} onChange={(event) => change({ stock: event.target.value })} placeholder="0" />}
                  </Field>
                </div>
              )}
              <Field label="SKU" hint="Your own code for this product. Not needed." className="sm:max-w-[calc((100%-2rem)/3)]">
                {(id) => <Input id={id} value={form.sku} onChange={(event) => change({ sku: event.target.value })} />}
              </Field>
            </Panel>
            <ProductVariants form={form} change={change} />
            <Panel title="Delivery and VAT">
              <div className="flex items-center justify-between gap-4">
                <label htmlFor={freeId} className="text-[13px] font-medium">Free shipping</label>
                <Switch id={freeId} checked={form.isFree} onCheckedChange={(isFree) => change({ isFree })} />
              </div>
              <Field label="VAT rate" hint="Already inside the price, so the price stays the same." className="sm:max-w-72">
                {(id) => <VatRateSelect id={id} value={form.vatRate} onChange={(vatRate) => change({ vatRate })} />}
              </Field>
            </Panel>
          </>
        )}

        {step === LAST && <ProductReview form={form} category={category} vatRate={rate} missing={missingIn({ ...form, status: 'active' })} onStep={go} onStatus={(status) => change({ status })} />}
      </div>
    </form>
  );
}
