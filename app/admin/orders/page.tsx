'use client';

import { TableState } from '@/components/admin/table-state';
import { StatusBadge } from '@/components/admin/status-badge';
import { useApi, useSettled } from '@/lib/use-api';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/hooks/use-toast';
import { useSearchParams } from 'next/navigation';
import { formatCurrency } from '@/lib/currency';
import { apiFetch } from '@/lib/api-client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';


const PAGE_SIZE = 10;

export default function OrdersPage() {
  return (
    <OrderList />
  );
}

function OrderList() {
  const [page, setPage] = useState(1);
  const asked = useSearchParams().get('search') || '';
  const [search, setSearch] = useState(asked);
  // The search in the top bar also works while this page is open.
  const [shownAsked, setShownAsked] = useState(asked);
  if (asked !== shownAsked) {
    setShownAsked(asked);
    setSearch(asked);
    setPage(1);
  }
  const [statusFilter, setStatusFilter] = useState('all');

  const [activeTab, setActiveTab] = useState<'all' | 'cod'>('all');
  const [isDeleting, setIsDeleting] = useState<number | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const key = 'adminOrdersLastSeenAt';
    localStorage.setItem(key, String(Date.now()));
    window.dispatchEvent(new Event('admin-orders-seen-updated'));
  }, []);

  const settledSearch = useSettled(search.trim());
  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (settledSearch) query.set('search', settledSearch);
  if (statusFilter !== 'all') query.set('status', statusFilter);
  if (activeTab === 'cod') query.set('method', 'cod');
  const { data: orders = [], result, error, isLoading, reload } = useApi<any[]>(`/api/orders?${query}`);
  const total = result?.total || 0;

  const normalizeStatus = (status: string) => {
    if (!status) return 'Pending';
    const cleaned = status.replace(/_/g, ' ');
    return cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const splitPaymentMethod = (raw: string | null | undefined, brand?: string | null, methodType?: string | null) => {
    if (brand) return { gateway: 'Worldline', detail: String(brand).toUpperCase() };
    if (methodType) return { gateway: 'Worldline', detail: String(methodType).toUpperCase() };
    if (!raw) return { gateway: 'Worldline', detail: '-' };
    const value = String(raw).trim().toUpperCase();
    if (value.startsWith('WORLDLINE_')) {
      return { gateway: 'Worldline', detail: value.replace('WORLDLINE_', '') };
    }
    if (value === 'WORLDLINE') return { gateway: 'Worldline', detail: '-' };
    return { gateway: normalizeStatus(value), detail: '-' };
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handleDeleteCod = async (orderId: number) => {
    try {
      setIsDeleting(orderId);
      const response = await apiFetch(`${API_BASE_URL}/api/orders/${orderId}`, {
        method: 'DELETE'
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Failed to delete');
      if (orders.length === 1 && page > 1) setPage(page - 1);
      else await reload();
      toast({
        title: 'COD order deleted',
        description: `Order #${orderId} removed successfully.`
      });
    } catch (err: any) {
      toast({
        title: 'Delete failed',
        description: err?.message || 'Failed to delete order',
        variant: 'destructive'
      });
    } finally {
      setIsDeleting(null);
    }
  };

  return (
    <>
        <div className="space-y-4">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Orders</h1>
            <p className="text-muted-foreground text-xs mt-1">Manage all customer orders</p>
          </div>

          {/* Filters and Search */}
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-xs relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search by order number or customer..."
                aria-label="Search orders"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="w-full pl-9 pr-4 py-2 rounded-md bg-card border border-border text-xs focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring"
              />
            </div>
            <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setPage(1); }}>
              <SelectTrigger aria-label="Status" className="w-44 bg-card text-xs">
                <SelectValue placeholder="All Orders" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Orders</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="confirmed">Confirmed</SelectItem>
                <SelectItem value="preparing">Preparing</SelectItem>
                <SelectItem value="out for delivery">Out for Delivery</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Orders Table */}
          <Tabs value={activeTab} onValueChange={(v) => {
              setActiveTab(v as 'all' | 'cod');
              setPage(1);
            }}>
            <TabsList className="bg-transparent p-0 gap-2">
              <TabsTrigger
                value="all"
                className="data-[state=active]:bg-secondary data-[state=active]:shadow-none text-muted-foreground data-[state=active]:text-foreground"
              >
                All Orders
              </TabsTrigger>
              <TabsTrigger
                value="cod"
                className="data-[state=active]:bg-secondary data-[state=active]:shadow-none text-muted-foreground data-[state=active]:text-foreground"
              >
                COD Orders
              </TabsTrigger>
            </TabsList>
            <TabsContent value={activeTab}>
              <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="border-b border-border bg-muted">
                        <th className="px-4 py-2 text-left font-semibold text-foreground">Order ID</th>
                        <th className="px-4 py-2 text-left font-semibold text-foreground">Customer</th>
                        <th className="px-4 py-2 text-left font-semibold text-foreground">Amount</th>
                        <th className="px-4 py-2 text-left font-semibold text-foreground">Status</th>
                        <th className="px-4 py-2 text-left font-semibold text-foreground">Payment</th>
                        <th className="px-4 py-2 text-left font-semibold text-foreground">Payment Mode</th>
                        <th className="px-4 py-2 text-left font-semibold text-foreground">Date</th>
                        <th className="px-4 py-2 text-left font-semibold text-foreground">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      <TableState columns={8} isLoading={isLoading} error={error} isEmpty={orders.length === 0} empty={activeTab === 'cod' ? 'No COD orders found.' : 'No orders found.'} onRetry={reload} />
                      {orders.map((order) => (
                        <tr key={order.id} className="border-b border-border hover:bg-muted">
                          <td className="px-4 py-2 text-foreground whitespace-nowrap">{order.order_number || order.id}</td>
                          <td className="px-4 py-2 text-foreground">{order.customer_name || '-'}</td>
                          <td className="px-4 py-2 text-foreground whitespace-nowrap">{formatCurrency(Number(order.total_amount || 0))}</td>
                          <td className="px-4 py-2">
                            <StatusBadge>{String(order.status || 'Pending')}</StatusBadge>
                          </td>
                          <td className="px-4 py-2">
                            <StatusBadge>{String(order.payment_status || 'Pending')}</StatusBadge>
                          </td>
                          <td className="px-4 py-2 text-foreground whitespace-nowrap">
                            {(() => {
                              const parts = splitPaymentMethod(
                                order.payment_method || order.paymentMethod || order.method || order.payment_gateway,
                                order.payment_brand,
                                order.payment_method_type
                              );
                              return parts.detail !== '-' ? parts.detail : parts.gateway;
                            })()}
                          </td>
                          <td className="px-4 py-2 text-muted-foreground whitespace-nowrap">
                            {order.created_at ? new Date(order.created_at).toLocaleDateString() : '-'}
                          </td>
                          <td className="px-4 py-2 flex items-center gap-3">
                            <Link
                              href={`/admin/orders/${order.id}`}
                              className="inline-flex items-center gap-3 text-primary hover:text-primary/80 font-medium"
                            >
                              View
                            </Link>
                            {activeTab === 'cod' && (
                              <ConfirmDialog
                                title={`Delete COD order #${order.order_number || order.id}?`}
                                description={`Customer: ${order.customer_name || 'Unknown'}. This will permanently delete the order, its items, and payment record.`}
                                confirmText={isDeleting === order.id ? 'Deleting...' : 'Delete'}
                                confirmVariant="destructive"
                                disabled={isDeleting === order.id}
                                onConfirm={() => handleDeleteCod(order.id)}
                                trigger={
                                  <Button variant="destructive" size="sm" disabled={isDeleting === order.id}>
                                    {isDeleting === order.id ? 'Deleting...' : 'Delete'}
                                  </Button>
                                }
                              />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between px-6 py-3 border-t border-border">
                  <span className="text-xs text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                      Prev
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
    </>
  );
}
