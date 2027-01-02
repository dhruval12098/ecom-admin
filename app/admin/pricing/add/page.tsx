'use client';

import Link from 'next/link';
import { toast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { askFirst } from '@/components/ui/ask-first';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {

  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { ArrowLeft, Check, ChevronsUpDown, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { showError } from '@/lib/show-error';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

export default function AddPricingPage() {
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [specialProducts, setSpecialProducts] = useState<any[]>([]);
  const scheduleTypeOptions = [
    'discount_campaign',
    'festival_pricing',
    'happy_hour'
  ];
  const [form, setForm] = useState({
    productType: 'normal',
    productId: '',
    variantId: '',
    normalPrice: '',
    scheduledPrice: '',
    scheduleType: 'discount_campaign',
    startAt: '',
    endAt: '',
    status: 'scheduled',
    notes: ''
  });
  const [scheduleTypeOption, setScheduleTypeOption] = useState('discount_campaign');
  const [customScheduleType, setCustomScheduleType] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [variants, setVariants] = useState<any[]>([]);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await apiFetch(`${API_BASE_URL}/api/products/list`);
        const result = await response.json();
        if (result.success && Array.isArray(result.data)) {
          setProducts(result.data);
        }
      } catch (error) {
        showError('Could not load the products', error);
      }
    };
    fetchProducts();
  }, []);

  useEffect(() => {
    const fetchSpecialProducts = async () => {
      try {
        const response = await apiFetch(`${API_BASE_URL}/api/special-products`);
        const result = await response.json();
        if (result.success && Array.isArray(result.data)) {
          setSpecialProducts(result.data);
        }
      } catch (error) {
        showError('Could not load the special products', error);
      }
    };
    fetchSpecialProducts();
  }, []);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      productId: '',
      variantId: '',
      normalPrice: ''
    }));
    setVariants([]);
  }, [form.productType]);

  useEffect(() => {
    if (!form.productId) return;
    const pool = form.productType === 'special' ? specialProducts : products;
    const selected = pool.find((p) => String(p.id) === String(form.productId));
    if (selected && selected.price !== undefined && selected.price !== null) {
      setForm((prev) => ({ ...prev, normalPrice: String(selected.price) }));
    }
  }, [form.productId, form.productType, products, specialProducts]);

  useEffect(() => {
    const loadVariants = async () => {
      if (form.productType !== 'normal') {
        setVariants([]);
        setForm((prev) => ({ ...prev, variantId: '' }));
        return;
      }
      if (!form.productId) {
        setVariants([]);
        setForm((prev) => ({ ...prev, variantId: '' }));
        return;
      }
      try {
        const response = await apiFetch(`${API_BASE_URL}/api/products/${form.productId}/variants`);
        const result = await response.json();
        if (result.success && Array.isArray(result.data)) {
          setVariants(result.data);
          setForm((prev) => ({ ...prev, variantId: '' }));
        } else {
          setVariants([]);
          setForm((prev) => ({ ...prev, variantId: '' }));
        }
      } catch (error) {
        setVariants([]);
        setForm((prev) => ({ ...prev, variantId: '' }));
        showError('Could not load the choices of this product', error);
      }
    };
    loadVariants();
  }, [form.productId, form.productType]);

  useEffect(() => {
    if (!form.variantId) return;
    const selectedVariant = variants.find((v) => String(v.id) === String(form.variantId));
    if (selectedVariant && selectedVariant.price !== undefined && selectedVariant.price !== null) {
      setForm((prev) => ({ ...prev, normalPrice: String(selectedVariant.price) }));
    }
  }, [form.variantId, variants]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedScheduleType =
      scheduleTypeOption === '__custom'
        ? customScheduleType.trim()
        : scheduleTypeOption;
    if (!resolvedScheduleType || !form.productId || !form.normalPrice || !form.scheduledPrice || !form.startAt || !form.endAt) {
      showError('Not saved', 'Fill in the product, the type, both prices, and the start and end time.');
      return;
    }

    const normalPrice = Number(form.normalPrice);
    const scheduledPrice = Number(form.scheduledPrice);
    if (!(await askFirst({
      title: 'Add this price plan?', yes: 'Add plan',
      changes: [`Price: €${normalPrice.toFixed(2)} → €${scheduledPrice.toFixed(2)}`, `From ${new Date(form.startAt).toLocaleString('en-GB')} to ${new Date(form.endAt).toLocaleString('en-GB')}`]
    }))) return;
    const discountPercent = normalPrice > scheduledPrice ? Math.round(((normalPrice - scheduledPrice) / normalPrice) * 100) : null;

    try {
      setIsSaving(true);
      const response = await apiFetch(`${API_BASE_URL}/api/scheduled-pricing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productType: form.productType,
          productId: form.productType === 'special' ? null : Number(form.productId),
          specialProductId: form.productType === 'special' ? Number(form.productId) : null,
          variantId: form.productType === 'special' ? null : (form.variantId ? Number(form.variantId) : null),
          normalPrice,
          scheduledPrice,
          discountPercent,
          scheduleType: resolvedScheduleType,
          startAt: new Date(form.startAt).toISOString(),
          endAt: new Date(form.endAt).toISOString(),
          status: form.status,
          notes: form.notes || null
        })
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Create failed');
      toast({ title: 'Price plan added' });
      router.push('/admin/pricing');
    } catch (error) {
      showError('Not saved', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-4">
          <Button aria-label="Back" variant="outline" size="icon" asChild>
            <Link href="/admin/pricing">
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Add Pricing Schedule</h1>
            <p className="text-muted-foreground text-sm mt-1">Create a time-based price for a product</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="product-type" className="block text-sm font-medium text-foreground mb-2">Product Type</label>
            <Select
              value={form.productType}
              onValueChange={(value) => setForm((prev) => ({ ...prev, productType: value }))}
            >
              <SelectTrigger id="product-type" className="w-full">
                <SelectValue placeholder="Select product type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="normal">Normal Product</SelectItem>
                <SelectItem value="special">Special Product</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Product</label>
            <Popover open={productOpen} onOpenChange={setProductOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-label="Product"
                  aria-expanded={productOpen}
                  className="w-full justify-between bg-background"
                >
                  {form.productId
                    ? (form.productType === 'special'
                      ? specialProducts.find((p) => String(p.id) === String(form.productId))?.name
                      : products.find((p) => String(p.id) === String(form.productId))?.name)
                    : form.productType === 'special' ? 'Select a special product' : 'Select a product'}
                  <ChevronsUpDown className="ml-2 h-4 w-4 opacity-60" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search products..." />
                  <CommandList>
                    <CommandEmpty>No products found.</CommandEmpty>
                    <CommandGroup>
                      {(form.productType === 'special' ? specialProducts : products).map((p) => (
                        <CommandItem
                          key={p.id}
                          value={`${p.name ?? ''} ${p.id ?? ''}`}
                          onSelect={() => {
                            setForm((prev) => ({ ...prev, productId: String(p.id) }));
                            setProductOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              'mr-2 h-4 w-4',
                              String(form.productId) === String(p.id) ? 'opacity-100' : 'opacity-0'
                            )}
                          />
                          {p.name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {variants.length > 0 && (
            <div>
              <label htmlFor="variant" className="block text-sm font-medium text-foreground mb-2">Variant</label>
              <Select
                value={form.variantId}
                onValueChange={(value) => setForm((prev) => ({ ...prev, variantId: value }))}
              >
                <SelectTrigger id="variant" className="w-full">
                  <SelectValue placeholder="Select a variant" />
                </SelectTrigger>
                <SelectContent>
                  {variants.map((v) => (
                    <SelectItem key={v.id} value={String(v.id)}>
                      {v.name || v.type || `Variant ${v.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="normal-price" className="block text-sm font-medium text-foreground mb-2">Normal Price</label>
              <input id="normal-price"
                type="number"
                name="normalPrice"
                value={form.normalPrice}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 rounded-md bg-background border border-border"
              />
            </div>
            <div>
              <label htmlFor="scheduled-price" className="block text-sm font-medium text-foreground mb-2">Scheduled Price</label>
              <input id="scheduled-price"
                type="number"
                name="scheduledPrice"
                value={form.scheduledPrice}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 rounded-md bg-background border border-border"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="schedule-type" className="block text-sm font-medium text-foreground mb-2">Schedule Type</label>
              <Select value={scheduleTypeOption} onValueChange={setScheduleTypeOption}>
                <SelectTrigger id="schedule-type" className="w-full">
                  <SelectValue placeholder="Select a schedule type" />
                </SelectTrigger>
                <SelectContent>
                  {scheduleTypeOptions.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt.replace(/_/g, ' ')}
                    </SelectItem>
                  ))}
                  <SelectItem value="__custom">Custom...</SelectItem>
                </SelectContent>
              </Select>
              {scheduleTypeOption === '__custom' && (
                <input
                  type="text"
                  value={customScheduleType}
                  onChange={(e) => setCustomScheduleType(e.target.value)}
                  placeholder="e.g. new_year_offer"
                  className="mt-2 w-full px-4 py-2 rounded-md bg-background border border-border"
                />
              )}
            </div>
            <div>
              <label htmlFor="status" className="block text-sm font-medium text-foreground mb-2">Status</label>
              <Select
                value={form.status}
                onValueChange={(value) => setForm((prev) => ({ ...prev, status: value }))}
              >
                <SelectTrigger id="status" className="w-full">
                  <SelectValue placeholder="Select a status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="ended">Ended</SelectItem>
                  <SelectItem value="disabled">Disabled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="start-time" className="block text-sm font-medium text-foreground mb-2">Start Time</label>
              <input id="start-time"
                type="datetime-local"
                name="startAt"
                value={form.startAt}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 rounded-md bg-background border border-border"
              />
            </div>
            <div>
              <label htmlFor="end-time" className="block text-sm font-medium text-foreground mb-2">End Time</label>
              <input id="end-time"
                type="datetime-local"
                name="endAt"
                value={form.endAt}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 rounded-md bg-background border border-border"
              />
            </div>
          </div>

          <div>
            <label htmlFor="notes-optional" className="block text-sm font-medium text-foreground mb-2">Notes (optional)</label>
            <textarea id="notes-optional"
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows={3}
              className="w-full px-4 py-2 rounded-md bg-background border border-border"
            />
          </div>

          <div className="flex gap-3">
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Schedule
            </Button>
            <Button variant="outline" asChild>
              <Link href="/admin/pricing">Cancel</Link>
            </Button>
          </div>
        </form>
      </div>
  );
}
