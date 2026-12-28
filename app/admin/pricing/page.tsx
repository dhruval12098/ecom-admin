'use client';

import { TableState } from '@/components/admin/table-state';
import { useApi } from '@/lib/use-api';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Plus, Calendar, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useMemo } from 'react';
import { useToast } from '@/hooks/use-toast';
import { apiFetch } from '@/lib/api-client';
import { showError } from '@/lib/show-error';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';


type Schedule = {
  id: number;
  product_id: number | null;
  special_product_id?: number | null;
  product_type?: string | null;
  products?: { name?: string } | null;
  normal_price: number;
  scheduled_price: number;
  discount_percent: number | null;
  schedule_type: string;
  start_at: string;
  end_at: string;
  status: string;
};

const formatCurrency = (value: number) => `€ ${Number(value).toFixed(2)}`;

const deriveStatus = (status: string, startAt: string, endAt: string) => {
  if (status === 'disabled') return 'Disabled';
  const now = new Date();
  const start = new Date(startAt);
  const end = new Date(endAt);
  if (now >= start && now <= end) return 'Active';
  if (now > end) return 'Ended';
  return 'Scheduled';
};

const NONE: Schedule[] = [];

export default function PricingPage() {
  const { data: schedules = NONE, error, isLoading, reload, setData: setSchedules } = useApi<Schedule[]>('/api/scheduled-pricing');
  const { data: specialProducts = [] } = useApi<any[]>('/api/special-products');
  const { toast } = useToast();

  const handleDelete = async (id: number) => {
    try {
      const response = await apiFetch(`${API_BASE_URL}/api/scheduled-pricing/${id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Delete failed');
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      toast({
        title: 'Deleted',
        description: 'Scheduled pricing entry removed.',
      });
    } catch (error) {
      showError('Delete failed', error);
    }
  };

  const counts = useMemo(() => {
    let active = 0;
    let scheduled = 0;
    let ended = 0;
    schedules.forEach((s) => {
      const status = deriveStatus(s.status, s.start_at, s.end_at);
      if (status === 'Active') active += 1;
      else if (status === 'Ended') ended += 1;
      else scheduled += 1;
    });
    return { active, scheduled, ended };
  }, [schedules]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Active':
        return 'tone-success';
      case 'Scheduled':
        return 'tone-info';
      case 'Ended':
        return 'tone-neutral';
      case 'Disabled':
        return 'tone-neutral';
      default:
        return 'tone-neutral';
    }
  };

  return (
    <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Scheduled Pricing</h1>
            <p className="text-muted-foreground text-sm mt-1">Manage time-based pricing and discounts</p>
          </div>
          <Button asChild>
            <Link href="/admin/pricing/add">
              <Plus className="w-4 h-4 mr-2" />
              Add Schedule
            </Link>
          </Button>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-secondary text-foreground rounded-lg">
                <Calendar className="w-5 h-5 text-primary" />
              </div>
              <p className="text-sm text-muted-foreground">Active Schedules</p>
            </div>
            <p className="text-2xl font-bold text-foreground">{isLoading ? '–' : counts.active}</p>
          </div>

          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-secondary text-foreground rounded-lg">
                <Clock className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">Scheduled</p>
            </div>
            <p className="text-2xl font-bold text-foreground">{isLoading ? '–' : counts.scheduled}</p>
          </div>

          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-secondary text-foreground rounded-lg">
                <Calendar className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">Completed</p>
            </div>
            <p className="text-2xl font-bold text-foreground">{isLoading ? '–' : counts.ended}</p>
          </div>
        </div>

        {/* Pricing Table */}
        <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="px-6 py-3 text-left text-xs font-semibold text-foreground">Product</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-foreground">Normal Price</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-foreground">Scheduled Price</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-foreground">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-foreground">Duration</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-foreground">Discount</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-foreground">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                <TableState columns={8} isLoading={isLoading} error={error} isEmpty={schedules.length === 0} empty="No price plans yet." onRetry={reload} />
                {schedules.map((item) => {
                  const status = deriveStatus(item.status, item.start_at, item.end_at);
                  const discount = item.discount_percent !== null
                    ? `${Number(item.discount_percent).toFixed(0)}%`
                    : `${Math.round(((item.normal_price - item.scheduled_price) / item.normal_price) * 100)}%`;
                  const isSpecial = String(item.product_type || '').toLowerCase() === 'special' || Boolean(item.special_product_id);
                  const specialName = isSpecial
                    ? specialProducts.find((p) => String(p.id) === String(item.special_product_id))?.name
                    : null;
                  const displayName = isSpecial
                    ? (specialName || `Special Product #${item.special_product_id ?? ''}`.trim())
                    : (item.products?.name || `Product #${item.product_id}`);
                  return (
                    <tr key={item.id} className="border-b border-border hover:bg-muted/30 transition">
                      <td className="px-6 py-4 text-sm font-medium text-foreground">
                        {displayName}
                        {isSpecial && (
                          <span className="ml-2 inline-flex items-center rounded-full tone-warning px-2 py-0.5 text-[10px] font-semibold">
                            Special
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">{formatCurrency(item.normal_price)}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-primary">{formatCurrency(item.scheduled_price)}</td>
                      <td className="px-6 py-4 text-sm text-foreground capitalize">{item.schedule_type.replace(/_/g, ' ')}</td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        <div>{new Date(item.start_at).toLocaleString()}</div>
                        <div className="text-xs text-muted-foreground">to {new Date(item.end_at).toLocaleString()}</div>
                      </td>
                      <td className="px-6 py-4 text-sm font-semibold text-foreground text-primary">{discount}</td>
                      <td className="px-6 py-4 text-sm">
                        <Badge className={getStatusColor(status)}>{status}</Badge>
                      </td>
                      <td className="px-6 py-4 text-sm space-x-2">
                        <Link
                          href={`/admin/pricing/edit/${item.id}`}
                          className="inline-block py-1 text-primary hover:text-primary/80 font-medium"
                        >
                          Edit
                        </Link>
                        <ConfirmDialog
                          title="Delete schedule?"
                          description="This will permanently remove the scheduled pricing entry."
                          confirmText="Delete"
                          confirmVariant="destructive"
                          onConfirm={() => handleDelete(item.id)}
                          trigger={
                            <button className="inline-block py-1 text-destructive hover:text-destructive/80 font-medium">
                              Delete
                            </button>
                          }
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
  );
}
