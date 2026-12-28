'use client';

import React from "react"
import { toast } from '@/hooks/use-toast';

import { Button } from '@/components/ui/button';
import { ArrowLeft, CalendarIcon, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {

  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { apiFetch } from '@/lib/api-client';
import { showError } from '@/lib/show-error';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

export default function EditCouponPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [formData, setFormData] = useState({
    code: '',
    discountType: 'percentage',
    discountValue: '',
    usageLimit: '',
    status: 'active',
  });
  const [expiryDate, setExpiryDate] = useState<Date | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const fetchCoupon = async () => {
      try {
        const response = await apiFetch(`${API_BASE_URL}/api/coupons/${id}`);
        const result = await response.json();
        if (!result.success || !result.data) return;
        const c = result.data;
        setFormData({
          code: c.code || '',
          discountType: c.discount_type || 'percentage',
          discountValue: c.discount_value !== undefined && c.discount_value !== null ? String(c.discount_value) : '',
          usageLimit: c.usage_limit !== undefined && c.usage_limit !== null ? String(c.usage_limit) : '',
          status: c.status || 'active',
        });
        setExpiryDate(c.expiry_date ? new Date(c.expiry_date) : undefined);
      } catch (error) {
        showError('Could not load the coupon', error);
      }
    };
    if (id) fetchCoupon();
  }, [id]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code || !formData.discountValue || !expiryDate) {
      showError('Not saved', 'Fill in the code, the discount and the expiry date.');
      return;
    }

    try {
      setIsSaving(true);
      const response = await apiFetch(`${API_BASE_URL}/api/coupons/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: formData.code.trim(),
          discountType: formData.discountType,
          discountValue: Number(formData.discountValue),
          expiryDate: expiryDate.toISOString(),
          usageLimit: formData.usageLimit ? Number(formData.usageLimit) : null,
          status: formData.status
        })
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Update failed');
      toast({ title: 'Coupon saved' });
      router.push('/admin/coupons');
    } catch (error) {
      showError('Not saved', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button aria-label="Back" variant="outline" size="icon" asChild>
          <Link href="/admin/coupons">
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Edit Coupon</h1>
          <p className="text-muted-foreground text-sm mt-1">Update a discount coupon</p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Coupon Information */}
        <div className="bg-card border border-border rounded-lg p-6 space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Coupon Information</h2>

          <div>
            <label htmlFor="coupon-code" className="block text-sm font-medium text-foreground mb-2">Coupon Code</label>
            <input id="coupon-code"
              type="text"
              name="code"
              value={formData.code}
              onChange={handleChange}
              placeholder="e.g., SAVE10"
              required
              className="w-full px-4 py-2 rounded-md bg-background border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="discount-type" className="block text-sm font-medium text-foreground mb-2">Discount Type</label>
              <Select
                value={formData.discountType}
                onValueChange={(value) => setFormData((prev) => ({ ...prev, discountType: value }))}
              >
                <SelectTrigger id="discount-type" className="w-full">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">Percentage (%)</SelectItem>
                  <SelectItem value="fixed">Fixed Amount (EUR)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label htmlFor="discount-value" className="block text-sm font-medium text-foreground mb-2">Discount Value</label>
              <input id="discount-value"
                type="number"
                name="discountValue"
                value={formData.discountValue}
                onChange={handleChange}
                placeholder="e.g., 10"
                required
                className="w-full px-4 py-2 rounded-md bg-background border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Expiry Date</label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    'w-full justify-start text-left font-normal',
                    !expiryDate && 'text-muted-foreground'
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {expiryDate ? format(expiryDate, 'PPP') : 'Pick a date'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={expiryDate}
                  onSelect={setExpiryDate}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          <div>
            <label htmlFor="usage-limit" className="block text-sm font-medium text-foreground mb-2">Usage Limit</label>
            <input id="usage-limit"
              type="number"
              name="usageLimit"
              value={formData.usageLimit}
              onChange={handleChange}
              placeholder="e.g., 100"
              className="w-full px-4 py-2 rounded-md bg-background border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring"
            />
          </div>

          <div>
            <label htmlFor="status" className="block text-sm font-medium text-foreground mb-2">Status</label>
            <Select
              value={formData.status}
              onValueChange={(value) => setFormData((prev) => ({ ...prev, status: value }))}
            >
              <SelectTrigger id="status" className="w-full">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <Button type="submit" disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin/coupons">Cancel</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
