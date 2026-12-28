'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Choice, Figures, Panel } from '@/components/admin/panel';
import { StatusBadge, type Tone } from '@/components/admin/status-badge';
import { Skeleton, TableState } from '@/components/admin/table-state';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/currency';
import { changeText, summarize, type DashboardOrder, type Range } from '@/lib/dashboard';
import { isPublished, stockLevel, type ListProduct } from '@/lib/product-list';
import { useApi } from '@/lib/use-api';

// The drawing code is large, so the numbers do not wait for it.
const SalesChart = dynamic(() => import('@/components/dashboard/sales-chart'), { ssr: false, loading: () => <Skeleton className="h-full w-full" /> });

type Overview = { orders: DashboardOrder[]; best_sellers: { name: string; sales: number; revenue: number }[] };
type RecentOrder = { id: number; order_number: string | null; customer_name: string | null; total_amount: number; status: string | null; created_at: string | null };

const NO_ORDERS: DashboardOrder[] = [];
const NO_PRODUCTS: ListProduct[] = [];
const RANGES = [['day', 'Today'], ['week', '7 days'], ['month', '30 days']] as const;
const BEFORE = { day: 'than yesterday', week: 'than the 7 days before', month: 'than the 30 days before' };

export default function DashboardPage() {
  const [range, setRange] = useState<Range>('week');
  const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue');
  const [kind, setKind] = useState<'line' | 'bar'>('line');
  const { data: overview, error, isLoading, reload } = useApi<Overview>('/api/reports/dashboard');
  const { data: products = NO_PRODUCTS, isLoading: isCounting } = useApi<ListProduct[]>('/api/products/list');
  const { data: recent = [], isLoading: isReading, error: recentError, reload: readAgain } = useApi<RecentOrder[]>('/api/orders?page=1&pageSize=5');
  const { result: waiting } = useApi<RecentOrder[]>('/api/orders?page=1&pageSize=1&status=pending');

  const orders = overview?.orders || NO_ORDERS;
  const { now, before, today, points } = useMemo(() => summarize(orders, range), [orders, range]);
  const shop = useMemo(() => {
    const published = products.filter(isPublished);
    return {
      published: published.length,
      drafts: products.length - published.length,
      out: published.filter((product) => stockLevel(product) === 'out').length,
      low: published.filter((product) => stockLevel(product) === 'low').length
    };
  }, [products]);

  const note = (current: number, previous: number) => {
    const text = changeText(current, previous);
    return text ? <><span className="font-medium text-foreground">{text}</span> {BEFORE[range]}</> : undefined;
  };
  const todo: { label: string; count: number | undefined; href: string; tone: Tone }[] = [
    { label: 'Orders to confirm', count: waiting?.total, href: '/admin/orders', tone: 'warning' },
    { label: 'Published, out of stock', count: isCounting ? undefined : shop.out, href: '/admin/inventory', tone: 'danger' },
    { label: 'Published, low stock', count: isCounting ? undefined : shop.low, href: '/admin/inventory', tone: 'warning' },
    { label: 'Drafts to finish', count: isCounting ? undefined : shop.drafts, href: '/admin/products', tone: 'neutral' }
  ];
  const isEmpty = points.every((point) => point[metric] === 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isLoading ? 'How your shop is doing.' : `${today || 'No'} order${today === 1 ? '' : 's'} today${isCounting ? '' : ` · ${shop.published} products in the shop`}`}
          </p>
        </div>
        <Choice label="Period" value={range} options={RANGES} onChange={setRange} />
      </div>

      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-border p-4 text-sm"><span>The numbers could not be loaded: {error}</span><Button size="sm" variant="outline" onClick={reload}>Try again</Button></div>}

      <Figures
        isLoading={isLoading}
        figures={[
          { label: 'Revenue', value: formatCurrency(now.revenue), note: note(now.revenue, before.revenue) },
          { label: 'Orders', value: String(now.orders), note: note(now.orders, before.orders) },
          { label: 'Customers', value: String(now.customers), note: note(now.customers, before.customers) },
          { label: 'Average order', value: formatCurrency(now.average), note: note(now.average, before.average) }
        ]}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel
          title={metric === 'revenue' ? 'Revenue' : 'Orders'}
          hint={`${range === 'day' ? 'Today, by hour' : `Last ${range === 'week' ? 7 : 30} days`}. Cancelled orders are not counted.`}
          action={
            <div className="flex flex-wrap gap-2">
              <Choice label="Measure" value={metric} options={[['revenue', 'Revenue'], ['orders', 'Orders']]} onChange={setMetric} />
              <Choice label="Chart" value={kind} options={[['line', 'Line'], ['bar', 'Bar']]} onChange={setKind} />
            </div>
          }
        >
          <div className="h-72 px-3 pb-4">
            {isLoading ? <Skeleton className="h-full w-full" /> : isEmpty
              ? <p className="flex h-full items-center justify-center text-sm text-muted-foreground">No orders in this period.</p>
              : <SalesChart points={points} metric={metric} kind={kind} />}
          </div>
          {!isLoading && !isEmpty && (
            <table className="sr-only">
              <caption>{metric === 'revenue' ? 'Revenue' : 'Orders'} per {range === 'day' ? 'hour' : 'day'}</caption>
              <tbody>{points.map((point) => <tr key={point.key}><th scope="row">{point.label}</th><td>{metric === 'revenue' ? formatCurrency(point.revenue) : point.orders}</td></tr>)}</tbody>
            </table>
          )}
        </Panel>

        <Panel title="Needs your attention">
          <ul className="divide-y divide-border border-t border-border">
            {todo.map(({ label, count, href, tone }) => (
              <li key={label}>
                <Link href={href} className="flex items-center gap-3 px-5 py-3.5 text-[13px] hover:bg-muted">
                  <span className="flex-1">{label}</span>
                  {count === undefined ? <Skeleton className="h-5 w-8" /> : count === 0 ? <span className="text-muted-foreground">None</span> : <StatusBadge tone={tone}>{String(count)}</StatusBadge>}
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Recent orders" action={<Link href="/admin/orders" className="py-1 text-[13px] font-medium underline-offset-2 hover:underline">All orders</Link>}>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Recent orders">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead>
                <tr className="border-y border-border bg-muted text-left text-xs text-muted-foreground [&>th]:px-5 [&>th]:py-2 [&>th]:font-medium">
                  <th>Order</th><th>Customer</th><th className="text-right">Amount</th><th>Status</th><th>Date</th>
                </tr>
              </thead>
              <tbody>
                <TableState columns={5} rows={5} isLoading={isReading} error={recentError} isEmpty={recent.length === 0} empty="No orders yet." onRetry={readAgain} />
                {recent.map((order) => (
                  <tr key={order.id} className="border-b border-border last:border-0 hover:bg-muted [&>td]:px-5 [&>td]:py-2.5">
                    <td><Link href={`/admin/orders/${order.id}`} className="inline-block py-1 font-medium underline-offset-2 hover:underline">{order.order_number || order.id}</Link></td>
                    <td className="max-w-48 truncate">{order.customer_name || '–'}</td>
                    <td className="whitespace-nowrap text-right tabular-nums">{formatCurrency(Number(order.total_amount || 0))}</td>
                    <td><StatusBadge>{order.status || 'Pending'}</StatusBadge></td>
                    <td className="whitespace-nowrap text-muted-foreground">{order.created_at ? new Date(order.created_at).toLocaleDateString('en-GB') : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Best sellers" hint="Of all time">
          <ol className="divide-y divide-border border-t border-border text-[13px]">
            {isLoading && [1, 2, 3, 4, 5].map((n) => <li key={n} className="px-5 py-3.5"><Skeleton className="h-4 w-3/4" /></li>)}
            {!isLoading && !overview?.best_sellers.length && <li className="px-5 py-6 text-center text-muted-foreground">Nothing sold yet.</li>}
            {overview?.best_sellers.map((product) => (
              <li key={product.name} className="flex items-center gap-3 px-5 py-3">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{product.name}</span><span className="text-xs text-muted-foreground">{product.sales} sold</span></span>
                <span className="tabular-nums">{formatCurrency(Number(product.revenue))}</span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}
