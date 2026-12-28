'use client';

import { TableState } from '@/components/admin/table-state';
import { StatusBadge } from '@/components/admin/status-badge';
import { useApi } from '@/lib/use-api';
import { Button } from '@/components/ui/button';
import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import Loading from './loading';
import { formatCurrency } from '@/lib/currency';



const NONE: any[] = [];

export default function PaymentsPage() {
  const searchParams = useSearchParams();
  const search = searchParams.get('search') || '';
  const [localSearch, setLocalSearch] = useState(search);

  const { data: payments = NONE, error, isLoading, reload } = useApi<any[]>('/api/payments');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const filteredPayments = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    if (!q) return payments;
    return payments.filter((payment) => {
      const orderId = String(payment.order_id || '').toLowerCase();
      const transactionId = String(payment.transaction_id || '').toLowerCase();
      const name = String(payment.customer_name || '').toLowerCase();
      return orderId.includes(q) || transactionId.includes(q) || name.includes(q);
    });
  }, [localSearch, payments]);

  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / pageSize));
  const pagedPayments = filteredPayments.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [localSearch]);

  return (
    <Suspense fallback={<Loading />}>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Payments</h1>
          <p className="text-muted-foreground text-sm mt-1">Transaction history and payment management</p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search transactions..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-md bg-card border border-border focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring"
          />
        </div>

        {/* Payments Table */}
        <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="px-6 py-2 text-left font-semibold text-foreground">Order ID</th>
                  <th className="px-6 py-2 text-left font-semibold text-foreground">Customer</th>
                  <th className="px-6 py-2 text-left font-semibold text-foreground">Amount</th>
                  <th className="px-6 py-2 text-left font-semibold text-foreground">Method</th>
                  <th className="px-6 py-2 text-left font-semibold text-foreground">Transaction ID</th>
                  <th className="px-6 py-2 text-left font-semibold text-foreground">Status</th>
                  <th className="px-6 py-2 text-left font-semibold text-foreground">Paid At</th>
                </tr>
              </thead>
              <tbody>
                <TableState columns={7} isLoading={isLoading} error={error} isEmpty={filteredPayments.length === 0} empty="No payments found." onRetry={reload} />
                {pagedPayments.map((payment) => (
                  <tr key={payment.id} className="border-b border-border hover:bg-muted/30 transition">
                    <td className="px-6 py-2 text-foreground whitespace-nowrap">{payment.order_id}</td>
                    <td className="px-6 py-2 text-foreground">{payment.customer_name || '-'}</td>
                    <td className="px-6 py-2 text-foreground whitespace-nowrap">{formatCurrency(Number(payment.amount || 0))}</td>
                    <td className="px-6 py-2 text-muted-foreground">{payment.method || '-'}</td>
                    <td className="px-6 py-2 text-muted-foreground">{payment.transaction_id || '-'}</td>
                    <td className="px-6 py-2">
                      <StatusBadge>{String(payment.status || 'Pending')}</StatusBadge>
                    </td>
                    <td className="px-6 py-2 text-muted-foreground whitespace-nowrap">
                      {payment.created_at ? new Date(payment.created_at).toLocaleString() : '-'}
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
      </div>
    </Suspense>
  );
}
