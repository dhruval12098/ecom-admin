'use client';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, CalendarIcon, Upload } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { apiFetch } from '@/lib/api-client';
import { showError } from '@/lib/show-error';
import { formatCurrency } from '@/lib/currency';
import { rateName, useVatRates } from '@/lib/vat';
import { VatRateSelect } from '@/components/admin/vat-rate-select';
import { askFirst } from '@/components/ui/ask-first';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

const parseStoredDate = (value?: string | null) => {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

const formatDateForStorage = (value?: Date) => {
  if (!value) return '';
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

type SpecialProduct = {
  id: number;
  name: string;
  description?: string | null;
  category_id?: number | null;
  subcategory_id?: number | null;
  price?: number | null;
  original_price?: number | null;
  discount_percentage?: string | null;
  discount_color?: string | null;
  label_id?: number | null;
  image_url?: string | null;
  preorder_only?: boolean | null;
  order_start_date?: string | null;
  order_end_date?: string | null;
  pickup_day?: string | null;
  order_before_day?: string | null;
  pickup_time?: string | null;
  cutoff_time?: string | null;
  bulk_order_limit?: number | null;
  vat_rate_id?: number | null;
  status?: string | null;
};

type Props = {
  mode: 'add' | 'edit';
  initialCategories: any[];
  initialSubcategories: any[];
  initialProduct?: SpecialProduct | null;
};

export default function SpecialProductForm({
  mode,
  initialCategories,
  initialSubcategories,
  initialProduct
}: Props) {
  const { toast } = useToast();
  const router = useRouter();
  const { rateOf } = useVatRates();
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const [categories] = useState<any[]>(initialCategories || []);
  const [subcategories, setSubcategories] = useState<any[]>(initialSubcategories || []);
  const [labels, setLabels] = useState<any[]>([]);
  const [orderStartDate, setOrderStartDate] = useState<Date | undefined>(undefined);
  const [orderEndDate, setOrderEndDate] = useState<Date | undefined>(undefined);
  const [pickupDate, setPickupDate] = useState<Date | undefined>(undefined);

  const buildInitialState = useMemo(() => {
    return () => {
      if (mode === 'edit' && initialProduct) {
        const rawDiscount = initialProduct.discount_percentage || '';
        const discountValue = rawDiscount
          ? String(rawDiscount).replace(/[^0-9.]/g, '')
          : '';
        return {
          name: initialProduct.name || '',
          description: initialProduct.description || '',
          categoryId: initialProduct.category_id ? String(initialProduct.category_id) : '',
          subcategoryId: initialProduct.subcategory_id ? String(initialProduct.subcategory_id) : '',
          price:
            initialProduct.price !== null && initialProduct.price !== undefined
              ? String(initialProduct.price)
              : '',
          discountPercent: discountValue,
          labelId: initialProduct.label_id ? String(initialProduct.label_id) : '',
          preorderOnly: initialProduct.preorder_only ?? true,
          orderStartDate: initialProduct.order_start_date || '',
          orderEndDate: initialProduct.order_end_date || '',
          pickupDate: initialProduct.pickup_day || '',
          pickupTime: initialProduct.pickup_time || '',
          cutoffTime: initialProduct.cutoff_time || '',
          bulkOrderLimit:
            initialProduct.bulk_order_limit !== null && initialProduct.bulk_order_limit !== undefined
              ? String(initialProduct.bulk_order_limit)
              : '',
          vatRate: initialProduct.vat_rate_id ? String(initialProduct.vat_rate_id) : '',
          status: initialProduct.status || 'active'
        };
      }
      return {
        name: '',
        description: '',
        categoryId: '',
        subcategoryId: '',
        price: '',
        discountPercent: '',
        labelId: '',
        preorderOnly: true,
        orderStartDate: '',
        orderEndDate: '',
        pickupDate: '',
        pickupTime: '',
        cutoffTime: '',
        bulkOrderLimit: '',
        vatRate: '',
        status: 'active'
      };
    };
  }, [mode, initialProduct]);

  const [formData, setFormData] = useState(buildInitialState);
  const [primaryImage, setPrimaryImage] = useState(initialProduct?.image_url || '');
  const safeImage = primaryImage.trim();

  useEffect(() => {
    setFormData(buildInitialState());
    setPrimaryImage(initialProduct?.image_url || '');
  }, [buildInitialState, initialProduct]);

  useEffect(() => {
    if (mode === 'edit' && initialProduct) {
      setOrderStartDate(parseStoredDate(initialProduct.order_start_date));
      setOrderEndDate(parseStoredDate(initialProduct.order_end_date));
      setPickupDate(parseStoredDate(initialProduct.pickup_day));
    }
  }, [mode, initialProduct]);

  useEffect(() => {
    setSubcategories(initialSubcategories || []);
  }, [initialSubcategories]);

  useEffect(() => {
    if (!formData.categoryId) {
      setSubcategories([]);
      setLabels([]);
      return;
    }
    const fetchSubcategories = async () => {
      try {
        const response = await apiFetch(
          `${API_BASE_URL}/api/special-subcategories?categoryId=${formData.categoryId}`
        );
        const result = await response.json();
        if (result.success && Array.isArray(result.data)) {
          setSubcategories(result.data);
        }
      } catch (error) {
        showError('Could not load the subcategories', error);
      }
    };
    fetchSubcategories();
    const fetchLabels = async () => {
      try {
        const response = await apiFetch(
          `${API_BASE_URL}/api/special-category-labels?categoryId=${formData.categoryId}`
        );
        const result = await response.json();
        if (result.success && Array.isArray(result.data)) {
          setLabels(result.data);
        } else {
          setLabels([]);
        }
      } catch (error) {
        setLabels([]);
        showError('Could not load the labels', error);
      }
    };
    fetchLabels();
  }, [formData.categoryId]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      setFormData((prev) => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const uploadMainImage = async (file: File) => {
    if (file.size > MAX_UPLOAD_BYTES) {
      toast({
        title: 'File too large',
        description: 'Please upload an image smaller than 2 MB.',
        variant: 'destructive'
      });
      return;
    }
    setIsUploading(true);
    try {
      const formDataUpload = new FormData();
      formDataUpload.append('file', file);
      formDataUpload.append('fileName', file.name);
      formDataUpload.append('contentType', file.type);
      const response = await apiFetch(`${API_BASE_URL}/api/special-products/upload-main`, {
        method: 'POST',
        body: formDataUpload
      });
      const result = await response.json();
      if (result.success) {
        setPrimaryImage(result.data.publicUrl);
        toast({ title: 'Success', description: 'Main image uploaded.' });
      } else {
        throw new Error(result.error || 'Upload failed');
      }
    } catch (error) {
      showError('Main image upload failed', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.categoryId || !formData.price) {
      toast({
        title: 'Error',
        description: 'Name, category, and price are required.',
        variant: 'destructive'
      });
      return;
    }
    if (mode === 'edit' && !initialProduct?.id) {
      toast({
        title: 'Error',
        description: 'Missing product ID.',
        variant: 'destructive'
      });
      return;
    }
    if (isSaving) return;
    const old = buildInitialState();
    const isPublishing = formData.status === 'active' && (mode === 'add' || old.status !== 'active');
    const [oldRate, rate] = [rateOf(old.vatRate), rateOf(formData.vatRate)];
    const changes = formData.status !== 'active' ? [] : isPublishing ? [`Price: ${formatCurrency(Number(formData.price))}`] : [
      Number(old.price) !== Number(formData.price) && `Price: ${formatCurrency(Number(old.price))} → ${formatCurrency(Number(formData.price))}`,
      oldRate && rate && oldRate !== rate && `VAT: ${rateName(oldRate)} → ${rateName(rate)}`
    ].filter((line) => typeof line === 'string');
    if (changes.length && !(await askFirst({
      title: isPublishing ? `Publish ${formData.name}?` : `Change ${formData.name} in the shop?`, text: isPublishing ? 'Customers can see and order it at once.' : undefined,
      changes, yes: isPublishing ? 'Publish' : 'Save changes'
    }))) return;
    setIsSaving(true);
    try {
      const basePrice = Number(formData.price || 0);
      const discountNum = Number((formData as any).discountPercent || 0);
      const hasDiscount = Number.isFinite(discountNum) && discountNum > 0;
      const originalPrice = hasDiscount ? basePrice + (basePrice * discountNum / 100) : null;
      const payload = {
        categoryId: Number(formData.categoryId),
        subcategoryId: formData.subcategoryId ? Number(formData.subcategoryId) : null,
        name: formData.name,
        description: formData.description || null,
        price: basePrice,
        originalPrice,
        discountPercentage: hasDiscount ? `${discountNum}% Off` : null,
        discountColor: hasDiscount ? 'bg-red-500' : null,
        labelId: formData.labelId ? Number(formData.labelId) : null,
        imageUrl: safeImage || null,
        preorder_only: formData.preorderOnly,
        order_start_date: (formData as any).orderStartDate || null,
        order_end_date: (formData as any).orderEndDate || null,
        pickup_day: (formData as any).pickupDate || null,
        pickup_time: (formData as any).pickupTime || null,
        cutoff_time: formData.cutoffTime || null,
        bulk_order_limit: formData.bulkOrderLimit ? Number(formData.bulkOrderLimit) : null,
        vatRateId: formData.vatRate ? Number(formData.vatRate) : null,
        status: formData.status || 'active'
      };
      const url =
        mode === 'edit'
          ? `${API_BASE_URL}/api/special-products/${initialProduct?.id}`
          : `${API_BASE_URL}/api/special-products`;
      const response = await apiFetch(url, {
        method: mode === 'edit' ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Save failed');
      toast({
        title: 'Success',
        description: mode === 'edit' ? 'Special product updated.' : 'Special product created.'
      });
      router.push('/admin/special-products');
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error?.message || 'Failed to save special product.',
        variant: 'destructive'
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (mode === 'edit' && !initialProduct) {
    return (
      <div className="text-sm text-muted-foreground">Special product not found.</div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
        <div className="flex items-center gap-4">
          <Button aria-label="Back" variant="outline" size="icon" asChild>
            <Link href="/admin/special-products">
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {mode === 'edit' ? 'Edit Special Product' : 'Add Special Product'}
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              {mode === 'edit' ? 'Update special menu details' : 'Create a preorder-only item for special menus'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Basic Information</h2>
                <div>
                  <label htmlFor="product-name" className="block text-sm font-medium text-foreground mb-2">Product Name</label>
                  <Input id="product-name"
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g., Vada Pav"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="description" className="block text-sm font-medium text-foreground mb-2">Description</label>
                  <Textarea id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="e.g., Freshly made vada pav with chutney"
                    rows={4}
                    className="resize-none"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="special-category" className="block text-sm font-medium text-foreground mb-2">Special Category</label>
                    <Select
                      value={formData.categoryId}
                      onValueChange={(value) =>
                        setFormData((prev) => ({
                          ...prev,
                          categoryId: value,
                          subcategoryId: ''
                        }))
                      }
                    >
                      <SelectTrigger id="special-category">
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="special-subcategory" className="block text-sm font-medium text-foreground mb-2">Special Subcategory</label>
                    <Select
                      value={formData.subcategoryId || 'none'}
                      onValueChange={(value) =>
                        setFormData((prev) => ({ ...prev, subcategoryId: value === 'none' ? '' : value }))
                      }
                    >
                      <SelectTrigger id="special-subcategory">
                        <SelectValue placeholder="No subcategory" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No subcategory</SelectItem>
                        {subcategories.map((s: any) => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="label-tag" className="block text-sm font-medium text-foreground mb-2">Label Tag</label>
                    <Select
                      value={(formData as any).labelId || 'none'}
                      onValueChange={(value) =>
                        setFormData((prev) => ({ ...prev, labelId: value === 'none' ? '' : value }))
                      }
                    >
                      <SelectTrigger id="label-tag">
                        <SelectValue placeholder="No label" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No label</SelectItem>
                        {labels.map((label: any) => (
                          <SelectItem key={label.id} value={String(label.id)}>
                            {label.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Pricing</h2>
                <div>
                  <label htmlFor="price-eur" className="block text-sm font-medium text-foreground mb-2">Price (EUR)</label>
                  <Input id="price-eur"
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleChange}
                    placeholder="12.50"
                    min="0"
                    step="0.01"
                    required
                  />
                  <p className="text-xs text-muted-foreground mt-1">What the customer pays, with VAT in it.</p>
                </div>
                <div>
                  <label htmlFor="vat-rate" className="block text-sm font-medium text-foreground mb-2">VAT rate</label>
                  <VatRateSelect id="vat-rate" value={formData.vatRate} onChange={(vatRate) => setFormData((prev) => ({ ...prev, vatRate }))} />
                </div>
                <div>
                  <label htmlFor="discount" className="block text-sm font-medium text-foreground mb-2">Discount (%)</label>
                  <Input id="discount"
                    type="number"
                    name="discountPercent"
                    value={(formData as any).discountPercent || ''}
                    onChange={handleChange}
                    placeholder="0"
                    min="0"
                    step="0.01"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {formData.price && (formData as any).discountPercent
                      ? `Original price will be ${(
                          Number(formData.price) +
                          (Number(formData.price) * Number((formData as any).discountPercent || 0)) / 100
                        ).toFixed(2)}`
                      : 'Set a discount percentage to show strikethrough price.'}
                  </p>
                </div>
              </div>

              <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Availability</h2>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-4 py-3">
                  <div>
                    <div className="text-sm font-medium text-foreground">Preorder only</div>
                    <div className="text-xs text-muted-foreground">Disable to show instantly without cutoff times.</div>
                  </div>
                  <Switch
                    aria-label="Preorder only"
                    checked={formData.preorderOnly}
                    onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, preorderOnly: checked }))}
                  />
                </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-foreground mb-2">Order Start Date</label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                'w-full justify-start text-left font-normal',
                                !orderStartDate && 'text-muted-foreground'
                              )}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {orderStartDate ? format(orderStartDate, 'PPP') : 'Pick a date'}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={orderStartDate}
                              onSelect={(date) => {
                                setOrderStartDate(date);
                                setFormData((prev) => ({ ...prev, orderStartDate: formatDateForStorage(date) } as any));
                              }}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-foreground mb-2">Order End Date</label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                'w-full justify-start text-left font-normal',
                                !orderEndDate && 'text-muted-foreground'
                              )}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {orderEndDate ? format(orderEndDate, 'PPP') : 'Pick a date'}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={orderEndDate}
                              onSelect={(date) => {
                                setOrderEndDate(date);
                                setFormData((prev) => ({ ...prev, orderEndDate: formatDateForStorage(date) } as any));
                              }}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-foreground mb-2">Pickup Date</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={cn(
                              'w-full justify-start text-left font-normal',
                              !pickupDate && 'text-muted-foreground'
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {pickupDate ? format(pickupDate, 'PPP') : 'Pick a pickup date'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={pickupDate}
                            onSelect={(date) => {
                              setPickupDate(date);
                              setFormData((prev) => ({ ...prev, pickupDate: formatDateForStorage(date) } as any));
                            }}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <p className="mt-1 text-xs text-muted-foreground">
                        This is the actual collection date customers will see on the product page.
                      </p>
                    </div>
                    <div>
                      <label htmlFor="pickup-time" className="block text-sm font-medium text-foreground mb-2">Pickup Time</label>
                      <Input id="pickup-time"
                        type="time"
                        name="pickupTime"
                        value={(formData as any).pickupTime}
                        onChange={handleChange}
                      />
                    </div>
                    <div>
                      <label htmlFor="order-deadline" className="block text-sm font-medium text-foreground mb-2">Order Deadline</label>
                      <p className="mb-2 text-xs text-muted-foreground">
                        This is the cutoff time customers must order before.
                      </p>
                      <Input id="order-deadline"
                        type="time"
                        name="cutoffTime"
                        value={formData.cutoffTime}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="bulk-order-limit" className="block text-sm font-medium text-foreground mb-2">Bulk Order Limit</label>
                    <Input id="bulk-order-limit"
                      type="number"
                      name="bulkOrderLimit"
                      value={formData.bulkOrderLimit}
                      onChange={handleChange}
                      placeholder="e.g., 10"
                    />
                  </div>

                </div>

              <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Status</h2>
                <div>
                  <label htmlFor="product-status" className="block text-sm font-medium text-foreground mb-2">Product Status</label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData((prev) => ({ ...prev, status: value }))}
                  >
                    <SelectTrigger id="product-status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-card border border-border rounded-xl p-6">
                <label className="block text-sm font-semibold text-foreground mb-4">Display Image</label>
                <div className="mb-4 w-full aspect-4/3 rounded-lg bg-muted flex items-center justify-center overflow-hidden">
                  {safeImage ? (
                    <img src={safeImage} alt="Product" className="w-full h-full object-cover rounded-lg" />
                  ) : (
                    <div className="text-sm text-muted-foreground">No image</div>
                  )}
                </div>
                <label className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:bg-muted/50 transition cursor-pointer flex flex-col items-center">
                  <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm font-medium text-foreground">
                    {safeImage ? 'Replace main image' : 'Upload image'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Click to choose a file</p>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadMainImage(f);
                    }}
                    className="hidden"
                    disabled={isUploading}
                  />
                </label>
                {safeImage && (
                  <div className="mt-3">
                    <Button type="button" variant="outline" className="bg-transparent" onClick={() => setPrimaryImage('')}>
                      Remove Main Image
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Saving...' : mode === 'edit' ? 'Save Changes' : 'Save Product'}
            </Button>
            <Button variant="outline" asChild>
              <Link href="/admin/special-products">Cancel</Link>
            </Button>
          </div>
        </form>
      </div>
  );
}
