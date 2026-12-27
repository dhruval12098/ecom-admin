'use client';

import { StatCard } from '@/components/dashboard/stat-card';
import { RecentOrdersTable } from '@/components/dashboard/recent-orders-table';
import { OrdersChart } from '@/components/dashboard/orders-chart';
import { BestSellingProducts } from '@/components/dashboard/best-selling-products';
import {
  ShoppingCart,
  TrendingUp,
  Package,
  Users,
  AlertCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatCurrency } from '@/lib/currency';
import { apiFetch } from '@/lib/api-client';
import { toLocalDay } from '@/lib/local-time';
import { showError } from '@/lib/show-error';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

export default function DashboardPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [bestSellers, setBestSellers] = useState<{ name: string; sales: number; revenue: number }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [range, setRange] = useState<'day' | 'week' | 'month'>('week');

  useEffect(() => {
    const read = async (path: string) => {
      const result = await (await apiFetch(`${API_BASE_URL}${path}`)).json();
      if (!result.success) throw new Error(result.error);
      return result.data;
    };
    Promise.all([read('/api/reports/dashboard'), read('/api/products')])
      .then(([overview, productList]) => {
        setOrders(overview.orders);
        setBestSellers(overview.best_sellers);
        setProducts(productList);
      })
      .catch((e) => showError('Could not load the dashboard', e))
      .finally(() => setIsLoading(false));
  }, []);

  const rangeLabel = range === 'day' ? 'Today' : range === 'week' ? 'This Week' : 'This Month';

  const rangeBounds = useMemo(() => {
    const now = new Date();
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
    const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
    const startOfWeek = (d: Date) => {
      const copy = startOfDay(d);
      const day = copy.getDay(); // 0=Sun
      const mondayOffset = (day + 6) % 7;
      copy.setDate(copy.getDate() - mondayOffset);
      return copy;
    };
    const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);

    if (range === 'day') {
      const start = startOfDay(now);
      const end = now;
      const prevDay = new Date(start);
      prevDay.setDate(prevDay.getDate() - 1);
      return {
        start,
        end,
        prevStart: startOfDay(prevDay),
        prevEnd: endOfDay(prevDay)
      };
    }

    if (range === 'week') {
      const start = startOfWeek(now);
      const end = now;
      const prevStart = new Date(start);
      prevStart.setDate(prevStart.getDate() - 7);
      const prevEnd = new Date(start.getTime() - 1);
      return { start, end, prevStart, prevEnd };
    }

    const start = startOfMonth(now);
    const end = now;
    const prevStart = new Date(start.getFullYear(), start.getMonth() - 1, 1, 0, 0, 0, 0);
    const prevEnd = new Date(start.getTime() - 1);
    return { start, end, prevStart, prevEnd };
  }, [range]);

  const rangeStats = useMemo(() => {
    let currentOrders = 0;
    let prevOrders = 0;
    let currentRevenue = 0;
    let prevRevenue = 0;
    orders.forEach((order) => {
      if (!order.created_at) return;
      const created = new Date(order.created_at);
      const amount = Number(order.total_amount || 0);
      if (created >= rangeBounds.start && created <= rangeBounds.end) {
        currentOrders += 1;
        currentRevenue += amount;
      } else if (created >= rangeBounds.prevStart && created <= rangeBounds.prevEnd) {
        prevOrders += 1;
        prevRevenue += amount;
      }
    });
    return { currentOrders, prevOrders, currentRevenue, prevRevenue };
  }, [orders, rangeBounds]);

  const formatChange = (current: number, previous: number) => {
    if (previous <= 0) return undefined;
    const pct = ((current - previous) / previous) * 100;
    const sign = pct > 0 ? '+' : '';
    return `${sign}${pct.toFixed(1)}%`;
  };

  const todayStats = useMemo(() => {
    const todayKey = toLocalDay();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yKey = toLocalDay(yesterday);

    let todayOrders = 0;
    let yesterdayOrders = 0;

    orders.forEach((order) => {
      if (!order.created_at) return;
      const key = toLocalDay(order.created_at);
      if (key === todayKey) todayOrders += 1;
      if (key === yKey) yesterdayOrders += 1;
    });

    return { todayOrders, yesterdayOrders };
  }, [orders]);

  const rangeUsers = useMemo(() => {
    const ids = new Set<string>();
    orders.forEach((order) => {
      if (!order.created_at) return;
      const created = new Date(order.created_at);
      if (created < rangeBounds.start || created > rangeBounds.end) return;
      if (order.customer) ids.add(order.customer);
    });
    return ids.size;
  }, [orders, rangeBounds]);

  const lowStockCount = useMemo(() => {
    return products.filter((p) => Number(p.stock_quantity || 0) <= 5 || p.in_stock === false).length;
  }, [products]);

  const chartData = useMemo(() => {
    const days = range === 'day' ? 1 : range === 'week' ? 7 : 30;
    const buckets: Record<string, { orders: number; revenue: number }> = {};
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = toLocalDay(d);
      buckets[key] = { orders: 0, revenue: 0 };
    }

    orders.forEach((order) => {
      if (!order.created_at) return;
      const key = toLocalDay(order.created_at);
      if (!buckets[key]) return;
      buckets[key].orders += 1;
      buckets[key].revenue += Number(order.total_amount || 0);
    });

    return Object.entries(buckets).map(([date, values]) => ({
      date,
      orders: values.orders,
      revenue: values.revenue
    }));
  }, [orders, range]);

  return (
    <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold text-foreground">Dashboard</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Welcome back! Here's your business overview.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="range" className="text-xs text-muted-foreground">Range</label>
            <select id="range"
              className="h-9 rounded-md bg-card border border-border px-3 text-sm text-foreground"
              value={range}
              onChange={(e) => setRange(e.target.value as 'day' | 'week' | 'month')}
            >
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard
            title={`Orders (${rangeLabel})`}
            value={`${rangeStats.currentOrders}`}
            change={formatChange(rangeStats.currentOrders, rangeStats.prevOrders)}
            comparedWith={range === 'day' ? 'from yesterday' : range === 'week' ? 'from last week' : 'from last month'}
            icon={ShoppingCart}
            color="blue"
          />
          <StatCard
            title={`Revenue (${rangeLabel})`}
            value={formatCurrency(rangeStats.currentRevenue)}
            change={formatChange(rangeStats.currentRevenue, rangeStats.prevRevenue)}
            comparedWith={range === 'day' ? 'from yesterday' : range === 'week' ? 'from last week' : 'from last month'}
            icon={TrendingUp}
            color="green"
          />
          <StatCard
            title="Total Products"
            value={`${products.length}`}
            icon={Package}
            color="purple"
          />
          <StatCard
            title={`Customers (${rangeLabel})`}
            value={`${rangeUsers}`}
            icon={Users}
            color="orange"
          />
          <StatCard
            title="Today's Orders"
            value={`${todayStats.todayOrders}`}
            change={formatChange(todayStats.todayOrders, todayStats.yesterdayOrders)}
            comparedWith="from yesterday"
            icon={ShoppingCart}
            color="blue"
          />
          <StatCard
            title="Low Stock Alerts"
            value={`${lowStockCount}`}
            icon={AlertCircle}
            color="red"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <OrdersChart data={chartData} isLoading={isLoading} />
          </div>
          <div>
            <BestSellingProducts products={bestSellers} isLoading={isLoading} />
          </div>
        </div>

        <RecentOrdersTable />
      </div>
  );
}
