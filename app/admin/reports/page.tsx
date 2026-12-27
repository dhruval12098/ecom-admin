'use client';

import { toLocalDay } from '@/lib/local-time';
import { Button } from '@/components/ui/button';
import { CalendarIcon, Download } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatCurrency } from '@/lib/currency';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { apiFetch } from '@/lib/api-client';
import { SummaryCards, OrderSummaryTable, OrderDetailTable, BookkeepingTable } from './_components/report-tables';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

type ReportTab = 'daily' | 'monthly' | 'payments' | 'bookkeeping';

export default function ReportsPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isReportLoading, setIsReportLoading] = useState(true);
  const [tab, setTab] = useState<ReportTab>('daily');
  const [bookkeepingTab, setBookkeepingTab] = useState<'daily' | 'monthly'>('daily');
  const [dailyDate, setDailyDate] = useState<Date | undefined>(new Date());
  const [dailyPage, setDailyPage] = useState(1);
  const [dailyPageSize, setDailyPageSize] = useState(25);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsPageSize, setPaymentsPageSize] = useState(25);
  const allowedReportStatuses = useMemo(
    () => new Set(['confirmed', 'preparing', 'out for delivery', 'delivered']),
    []
  );

  const [ordersStatus] = useState('');
  const [ordersFrom] = useState<Date | undefined>(undefined);
  const [ordersTo] = useState<Date | undefined>(undefined);
  const [paymentsFrom, setPaymentsFrom] = useState<Date | undefined>(undefined);
  const [paymentsTo, setPaymentsTo] = useState<Date | undefined>(undefined);
  const [monthlyKey, setMonthlyKey] = useState('');
  const [monthlyFrom, setMonthlyFrom] = useState('');
  const [monthlyTo, setMonthlyTo] = useState('');

  const fetchPayments = useCallback(async () => {
    try {
      const paymentsResponse = await apiFetch(`${API_BASE_URL}/api/payments`);
      const paymentsResult = await paymentsResponse.json();
      if (paymentsResult.success && Array.isArray(paymentsResult.data)) {
        setPayments(paymentsResult.data);
      } else {
        setPayments([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  useEffect(() => {
    const onFocus = () => {
      fetchPayments();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchPayments]);

  const todayKey = useMemo(() => toLocalDay(), []);
  const dailyKey = useMemo(
    () => (dailyDate ? format(dailyDate, 'yyyy-MM-dd') : todayKey),
    [dailyDate, todayKey]
  );
  const defaultMonthKey = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  useEffect(() => {
    if (!monthlyKey) setMonthlyKey(defaultMonthKey);
  }, [defaultMonthKey, monthlyKey]);

  useEffect(() => {
    if (tab === 'payments' || tab === 'daily' || tab === 'monthly' || tab === 'bookkeeping') {
      fetchPayments();
    }
  }, [tab, dailyKey, monthlyKey, fetchPayments]);

  const monthRange = (key: string) => {
    if (!key) return { from: '', to: '' };
    const [yearStr, monthStr] = key.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    if (!Number.isFinite(year) || !Number.isFinite(month)) return { from: '', to: '' };
    const lastDay = new Date(year, month, 0).getDate();
    return { from: `${key}-01`, to: `${key}-${String(lastDay).padStart(2, '0')}` };
  };

  const fetchReportOrders = async (from: string, to: string, status: string) => {
    setIsReportLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (status) params.set('status', status);
      const response = await apiFetch(`${API_BASE_URL}/api/reports/orders?${params.toString()}`);
      const result = await response.json();
      if (result.success && Array.isArray(result.data)) {
        setOrders(result.data);
      } else {
        setOrders([]);
      }
    } finally {
      setIsReportLoading(false);
    }
  };

  const fetchReportOrdersData = async (from: string, to: string, status: string) => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (status) params.set('status', status);
    const response = await apiFetch(`${API_BASE_URL}/api/reports/orders?${params.toString()}`);
    const result = await response.json();
    if (result.success && Array.isArray(result.data)) {
      return result.data;
    }
    return [];
  };

  useEffect(() => {
    if (tab === 'payments') return;
    if (tab === 'daily') {
      fetchReportOrders(dailyKey, dailyKey, '');
      return;
    }
    if (tab === 'monthly') {
      const range = monthRange(monthlyKey || defaultMonthKey);
      fetchReportOrders(range.from, range.to, '');
    }
  }, [tab, monthlyKey, ordersFrom, ordersTo, ordersStatus, dailyKey, defaultMonthKey]);

  useEffect(() => {
    setDailyPage(1);
  }, [dailyKey, tab]);

  const receivedPayments = useMemo(() => {
    const valid = new Set(['paid', 'success', 'succeeded', 'captured', 'completed', 'confirmed']);
    return payments.filter((p) => valid.has(String(p.status || '').toLowerCase()));
  }, [payments]);

  const filteredPayments = useMemo(() => {
    if (!paymentsFrom && !paymentsTo) return receivedPayments;
    return receivedPayments.filter((p) => {
      if (!p.created_at) return false;
      const created = new Date(p.created_at);
      if (paymentsFrom) {
        const start = new Date(paymentsFrom);
        start.setHours(0, 0, 0, 0);
        if (created < start) return false;
      }
      if (paymentsTo) {
        const end = new Date(paymentsTo);
        end.setHours(23, 59, 59, 999);
        if (created > end) return false;
      }
      return true;
    });
  }, [receivedPayments, paymentsFrom, paymentsTo]);

  useEffect(() => {
    if (tab !== 'payments') return;
    setPaymentsPage(1);
  }, [tab, paymentsFrom, paymentsTo, paymentsPageSize]);

  const paymentsPageCount = useMemo(() => {
    const size = Math.max(1, Number(paymentsPageSize) || 25);
    return Math.max(1, Math.ceil(filteredPayments.length / size));
  }, [filteredPayments.length, paymentsPageSize]);

  const paginatedPayments = useMemo(() => {
    const size = Math.max(1, Number(paymentsPageSize) || 25);
    const safePage = Math.min(Math.max(1, paymentsPage), paymentsPageCount);
    const start = (safePage - 1) * size;
    return filteredPayments.slice(start, start + size);
  }, [filteredPayments, paymentsPage, paymentsPageCount, paymentsPageSize]);

  const customerNameByOrder = useMemo(() => {
    const map: Record<string, string> = {};
    orders.forEach((order) => {
      if (order?.id) {
        map[String(order.id)] = order.customer_name || '';
      }
    });
    return map;
  }, [orders]);

  const reportOrders = useMemo(() => {
    return orders.filter((order) => {
      const status = String(order.status || '').toLowerCase();
      return allowedReportStatuses.has(status);
    });
  }, [orders, allowedReportStatuses]);

  const dailySoldProducts = useMemo(() => {
    return reportOrders.flatMap((order) => {
      const items = Array.isArray(order.items) ? order.items : [];
      return items.map((item: any, index: number) => {
        const rateRaw = item.tax_percent;
        const rate = rateRaw !== null && rateRaw !== undefined && rateRaw !== '' ? Number(rateRaw) : 0;
        const unitPrice = Number(item.unit_price || 0);
        const lineTotal = Number(item.total_price || 0);
        const tax = Number.isFinite(rate) ? lineTotal * (rate / 100) : 0;
        return {
          id: `${order.id}-${item.id || index}`,
          orderId: order.order_code || order.order_number || order.id || '',
          customer: order.customer_name || '',
          product: item.product_name || '',
          variant: item.variant_name || '',
          quantity: Number(item.quantity || 0),
          unitPrice,
          lineTotal,
          taxRate: Number.isFinite(rate) ? rate : 0,
          tax,
          gross: lineTotal + tax,
          date: order.created_at ? toLocalDay(order.created_at) : ''
        };
      });
    });
  }, [reportOrders]);

  const buildVatBuckets = (items: any[]) => {
    const buckets: Record<number, number> = { 6: 0, 12: 0, 21: 0 };
    items.forEach((item: any) => {
      const rateRaw = item.tax_percent;
      const rate = rateRaw !== null && rateRaw !== undefined && rateRaw !== '' ? Number(rateRaw) : 0;
      if (rate !== 6 && rate !== 12 && rate !== 21) return;
      const net = Number(item.total_price || 0);
      buckets[rate] += net * (rate / 100);
    });
    return buckets;
  };

  const bookkeepingDailyRows = useMemo(() => {
    const byDate: Record<string, { date: string; turnover: number; vat6: number; vat12: number; vat21: number }> = {};
    reportOrders.forEach((order) => {
      if (!order.created_at) return;
      const dateKey = toLocalDay(order.created_at);
      if (!byDate[dateKey]) {
        byDate[dateKey] = { date: dateKey, turnover: 0, vat6: 0, vat12: 0, vat21: 0 };
      }
      byDate[dateKey].turnover += Number(order.total_amount || 0);
      const items = Array.isArray(order.items) ? order.items : [];
      const buckets = buildVatBuckets(items);
      byDate[dateKey].vat6 += buckets[6] || 0;
      byDate[dateKey].vat12 += buckets[12] || 0;
      byDate[dateKey].vat21 += buckets[21] || 0;
    });
    return Object.values(byDate).sort((a, b) => (a.date > b.date ? 1 : -1));
  }, [reportOrders]);

  const bookkeepingMonthlyRows = useMemo(() => {
    const byMonth: Record<string, { month: string; turnover: number; vat6: number; vat12: number; vat21: number }> = {};
    reportOrders.forEach((order) => {
      if (!order.created_at) return;
      const created = new Date(order.created_at);
      const key = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}`;
      if (!byMonth[key]) {
        byMonth[key] = { month: key, turnover: 0, vat6: 0, vat12: 0, vat21: 0 };
      }
      byMonth[key].turnover += Number(order.total_amount || 0);
      const items = Array.isArray(order.items) ? order.items : [];
      const buckets = buildVatBuckets(items);
      byMonth[key].vat6 += buckets[6] || 0;
      byMonth[key].vat12 += buckets[12] || 0;
      byMonth[key].vat21 += buckets[21] || 0;
    });
    return Object.values(byMonth).sort((a, b) => (a.month > b.month ? 1 : -1));
  }, [reportOrders]);

  const summary = useMemo(() => {
    return reportOrders.reduce(
      (acc, order) => {
        acc.orders += 1;
        acc.subtotal += Number(order.subtotal || 0);
        acc.tax += Number(order.tax_amount || 0);
        acc.shipping += Number(order.shipping_fee || 0);
        acc.discount += Number(order.discount_amount || 0);
        acc.total += Number(order.total_amount || 0);
        return acc;
      },
      { orders: 0, subtotal: 0, tax: 0, shipping: 0, discount: 0, total: 0 }
    );
  }, [reportOrders]);

  const paymentByOrder = useMemo(() => {
    const map: Record<string, any> = {};
    payments.forEach((p) => {
      const key = String(p.order_id || '');
      if (!key) return;
      if (!map[key]) map[key] = p;
    });
    return map;
  }, [payments]);

  const csvEscape = (value: any) => {
    const text = String(value ?? '');
    if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };

  const downloadCsv = (fileName: string, header: string[], rows: any[][]) => {
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportDailySoldProducts = (fileName: string) => {
    downloadCsv(
      fileName,
      ['Order ID', 'Date', 'Customer', 'Product', 'Variant', 'Qty', 'Unit Price', 'Line Total', 'Tax Rate %', 'Tax', 'Gross'],
      dailySoldProducts.map((row) => [
        row.orderId,
        row.date,
        row.customer,
        row.product,
        row.variant,
        row.quantity,
        Number(row.unitPrice || 0).toFixed(2),
        Number(row.lineTotal || 0).toFixed(2),
        Number(row.taxRate || 0).toFixed(2),
        Number(row.tax || 0).toFixed(2),
        Number(row.gross || 0).toFixed(2)
      ])
    );
  };

  const buildOrderReportRows = (rows: any[]) => {
    return rows.map((order) => {
      const pay = paymentByOrder[String(order.id || '')];
      const items = Array.isArray(order.items) ? order.items : [];
      const vatBuckets: Record<number, number> = {};
      items.forEach((i: any) => {
        const rateRaw = i.tax_percent;
        const rate = rateRaw !== null && rateRaw !== undefined && rateRaw !== '' ? Number(rateRaw) : 0;
        const safe = Number.isFinite(rate) ? rate : 0;
        const net = Number(i.total_price || 0);
        if (!vatBuckets[safe]) vatBuckets[safe] = 0;
        vatBuckets[safe] += net * (safe / 100);
      });
      const vatTotal = Object.values(vatBuckets).reduce((sum, v) => sum + v, 0);
      return {
        orderId: order.order_code || order.order_number || order.id || '',
        orderNumber: order.order_number || '',
        customer: order.customer_name || '',
        phone: order.customer_phone || '',
        date: order.created_at ? toLocalDay(order.created_at) : '',
        paymentMethod: pay?.method || '',
        transactionId: pay?.transaction_id || '',
        paymentDate: pay?.created_at ? toLocalDay(pay.created_at) : '',
        paymentStatus: pay?.status || '',
        total: Number(order.total_amount || 0),
        tax: Number(order.tax_amount || 0),
        discount: Number(order.discount_amount || 0),
        vat: vatTotal,
        vatBuckets
      };
    });
  };

  const dailyOrderDetailRows = useMemo(() => buildOrderReportRows(reportOrders), [reportOrders, paymentByOrder]);

  const dailyOrderDetailPageCount = useMemo(() => {
    const size = Math.max(1, Number(dailyPageSize) || 25);
    return Math.max(1, Math.ceil(dailyOrderDetailRows.length / size));
  }, [dailyOrderDetailRows.length, dailyPageSize]);

  const paginatedDailyOrderDetailRows = useMemo(() => {
    const size = Math.max(1, Number(dailyPageSize) || 25);
    const safePage = Math.min(Math.max(1, dailyPage), dailyOrderDetailPageCount);
    const start = (safePage - 1) * size;
    return dailyOrderDetailRows.slice(start, start + size);
  }, [dailyOrderDetailRows, dailyPage, dailyOrderDetailPageCount, dailyPageSize]);

  const buildVatTotals = (rows: any[]) => {
    const buckets: Record<number, number> = { 6: 0, 12: 0, 21: 0 };
    rows.forEach((order) => {
      const items = Array.isArray(order.items) ? order.items : [];
      items.forEach((item: any) => {
        const rateRaw = item.tax_percent;
        const rate = rateRaw !== null && rateRaw !== undefined && rateRaw !== '' ? Number(rateRaw) : 0;
        if (!Number.isFinite(rate)) return;
        if (rate !== 6 && rate !== 12 && rate !== 21) return;
        const net = Number(item.total_price || 0);
        buckets[rate] += net * (rate / 100);
      });
    });
    const totalVat = buckets[6] + buckets[12] + buckets[21];
    return { buckets, totalVat };
  };

  const buildSummaryRow = (label: string, rows: any[]) => {
    const turnover = rows.reduce((sum, order) => sum + Number(order.total_amount || 0), 0);
    const { buckets, totalVat } = buildVatTotals(rows);
    return {
      label,
      turnover,
      vat6: buckets[6] || 0,
      vat12: buckets[12] || 0,
      vat21: buckets[21] || 0,
      totalVat
    };
  };

  const monthlyDailySummaryRows = useMemo(() => {
    const byDate: Record<string, any[]> = {};
    reportOrders.forEach((order) => {
      if (!order.created_at) return;
      const dateKey = toLocalDay(order.created_at);
      if (!byDate[dateKey]) byDate[dateKey] = [];
      byDate[dateKey].push(order);
    });
    return Object.keys(byDate)
      .sort()
      .map((dateKey) => buildSummaryRow(dateKey, byDate[dateKey] || []));
  }, [reportOrders]);

  const exportSummaryRows = (fileName: string, rows: Array<{ label: string; turnover: number; vat6: number; vat12: number; vat21: number; totalVat: number }>) => {
    downloadCsv(
      fileName,
      ['Date', 'Total Turnover', 'VAT 6%', 'VAT 12%', 'VAT 21%', 'Total VAT'],
      rows.map((r) => [
        r.label,
        Number(r.turnover || 0).toFixed(2),
        Number(r.vat6 || 0).toFixed(2),
        Number(r.vat12 || 0).toFixed(2),
        Number(r.vat21 || 0).toFixed(2),
        Number(r.totalVat || 0).toFixed(2)
      ])
    );
  };

  return (
    <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Reports</h1>
          <p className="text-muted-foreground text-sm mt-1">Sales and accounting exports</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button aria-pressed={tab === 'daily'} variant={tab === 'daily' ? 'default' : 'outline'} onClick={() => setTab('daily')}>Daily Sales</Button>
          <Button aria-pressed={tab === 'monthly'} variant={tab === 'monthly' ? 'default' : 'outline'} onClick={() => setTab('monthly')}>Monthly Sales</Button>
          <Button aria-pressed={tab === 'bookkeeping'} variant={tab === 'bookkeeping' ? 'default' : 'outline'} onClick={() => setTab('bookkeeping')}>Bookkeeping</Button>
          <Button aria-pressed={tab === 'payments'} variant={tab === 'payments' ? 'default' : 'outline'} onClick={() => setTab('payments')}>Payments Received</Button>
        </div>

        {tab === 'daily' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="text-xs text-muted-foreground">Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn('w-[180px] justify-start text-left font-normal', !dailyDate && 'text-muted-foreground')}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {dailyDate ? format(dailyDate, 'PPP') : 'Pick a date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={dailyDate} onSelect={setDailyDate} initialFocus />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  className="gap-2"
                  onClick={() => exportSummaryRows(`daily-summary-${dailyKey}.csv`, [buildSummaryRow(dailyKey, reportOrders)])}
                  disabled={reportOrders.length === 0}
                >
                  <Download className="w-4 h-4" />
                  Export Daily Summary CSV
                </Button>
                <Button
                  className="gap-2"
                  variant="outline"
                  onClick={() => exportDailySoldProducts(`daily-sold-products-${dailyKey}.csv`)}
                  disabled={dailySoldProducts.length === 0}
                >
                  <Download className="w-4 h-4" />
                  Export Detailed CSV
                </Button>
              </div>
            </div>
            <SummaryCards summary={summary} />
            <OrderSummaryTable rows={[buildSummaryRow(dailyKey, reportOrders)]} />
            <div className="flex items-center justify-between gap-3 flex-wrap text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <span>Rows</span>
                <select aria-label="Rows per page"
                  className="h-9 rounded-md bg-card border border-border px-2 text-sm text-foreground"
                  value={dailyPageSize}
                  onChange={(e) => setDailyPageSize(Number(e.target.value) || 25)}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span>
                  {dailyOrderDetailRows.length === 0
                    ? '0 results'
                    : `${Math.min((dailyPage - 1) * dailyPageSize + 1, dailyOrderDetailRows.length)}-${Math.min(dailyPage * dailyPageSize, dailyOrderDetailRows.length)} of ${dailyOrderDetailRows.length}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={dailyPage <= 1} onClick={() => setDailyPage((p) => Math.max(1, p - 1))}>
                  Prev
                </Button>
                <span>
                  Page {Math.min(Math.max(1, dailyPage), dailyOrderDetailPageCount)} of {dailyOrderDetailPageCount}
                </span>
                <Button variant="outline" size="sm" disabled={dailyPage >= dailyOrderDetailPageCount} onClick={() => setDailyPage((p) => Math.min(dailyOrderDetailPageCount, p + 1))}>
                  Next
                </Button>
              </div>
            </div>
            <OrderDetailTable rows={paginatedDailyOrderDetailRows} isLoading={isReportLoading} />
          </div>
        )}

        {tab === 'monthly' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 justify-between">
              <div className="flex items-center gap-3">
                <div>
                  <label htmlFor="month" className="text-xs text-muted-foreground">Month</label>
                  <input id="month"
                    type="month"
                    className="mt-1 px-3 py-2 rounded-md bg-card border border-border text-foreground text-sm"
                    value={monthlyKey}
                    onChange={(e) => setMonthlyKey(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  className="gap-2"
                  onClick={() => exportSummaryRows(`monthly-summary-${monthlyKey || defaultMonthKey}.csv`, monthlyDailySummaryRows)}
                  disabled={monthlyDailySummaryRows.length === 0}
                >
                  <Download className="w-4 h-4" />
                  Export Monthly Summary CSV
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="from-month" className="text-xs text-muted-foreground">From Month</label>
                <input id="from-month"
                  type="month"
                  className="mt-1 px-3 py-2 rounded-md bg-card border border-border text-foreground text-sm"
                  value={monthlyFrom}
                  onChange={(e) => setMonthlyFrom(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="to-month" className="text-xs text-muted-foreground">To Month</label>
                <input id="to-month"
                  type="month"
                  className="mt-1 px-3 py-2 rounded-md bg-card border border-border text-foreground text-sm"
                  value={monthlyTo}
                  onChange={(e) => setMonthlyTo(e.target.value)}
                />
              </div>
              <Button
                variant="outline"
                className="gap-2"
                onClick={async () => {
                  const range = monthRange(monthlyFrom || defaultMonthKey);
                  const rangeTo = monthRange(monthlyTo || monthlyFrom || defaultMonthKey);
                  const data = await fetchReportOrdersData(range.from, rangeTo.to, '');
                  const filtered = data.filter((order: any) => {
                    const status = String(order.status || '').toLowerCase();
                    return allowedReportStatuses.has(status);
                  });
                  const fromDate = new Date(range.from);
                  const toDate = new Date(rangeTo.to);
                  const rows: Array<{ label: string; turnover: number; vat6: number; vat12: number; vat21: number; totalVat: number }> = [];
                  const cursor = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
                  const end = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
                  while (cursor <= end) {
                    const key = toLocalDay(cursor);
                    const dayStart = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 0, 0, 0, 0);
                    const dayEnd = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 23, 59, 59, 999);
                    const dayRows = filtered.filter((order: any) => {
                      if (!order.created_at) return false;
                      const created = new Date(order.created_at);
                      return created >= dayStart && created <= dayEnd;
                    });
                    rows.push(buildSummaryRow(key, dayRows));
                    cursor.setDate(cursor.getDate() + 1);
                  }
                  exportSummaryRows(`monthly-range-${range.from}-to-${rangeTo.to}.csv`, rows);
                }}
                disabled={!monthlyFrom || !monthlyTo}
              >
                <Download className="w-4 h-4" />
                Export Month Range CSV
              </Button>
            </div>
            <SummaryCards summary={summary} />
            <OrderSummaryTable rows={monthlyDailySummaryRows} />
          </div>
        )}


        {tab === 'bookkeeping' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant={bookkeepingTab === 'daily' ? 'default' : 'outline'} onClick={() => setBookkeepingTab('daily')}>Daily</Button>
              <Button variant={bookkeepingTab === 'monthly' ? 'default' : 'outline'} onClick={() => setBookkeepingTab('monthly')}>Monthly</Button>
            </div>
            {bookkeepingTab === 'daily' ? (
              <BookkeepingTable rows={bookkeepingDailyRows} mode="daily" />
            ) : (
              <BookkeepingTable rows={bookkeepingMonthlyRows} mode="monthly" />
            )}
          </div>
        )}

        {tab === 'payments' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="text-xs text-muted-foreground">From</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn('w-[180px] justify-start text-left font-normal', !paymentsFrom && 'text-muted-foreground')}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {paymentsFrom ? format(paymentsFrom, 'PPP') : 'Pick a date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={paymentsFrom} onSelect={setPaymentsFrom} initialFocus />
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">To</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn('w-[180px] justify-start text-left font-normal', !paymentsTo && 'text-muted-foreground')}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {paymentsTo ? format(paymentsTo, 'PPP') : 'Pick a date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={paymentsTo} onSelect={setPaymentsTo} initialFocus />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              <Button
                className="gap-2"
                onClick={() =>
                  downloadCsv(
                    'payments-received.csv',
                    ['Order ID', 'Customer', 'Amount', 'Method', 'Transaction ID', 'Status', 'Paid At'],
                    filteredPayments.map((p) => [
                      p.order_id || '',
                      customerNameByOrder[String(p.order_id || '')] || '',
                      Number(p.amount || 0).toFixed(2),
                      p.method || '',
                      p.transaction_id || '',
                      p.status || '',
                      p.created_at ? toLocalDay(p.created_at) : ''
                    ])
                  )
                }
                disabled={filteredPayments.length === 0}
              >
                <Download className="w-4 h-4" />
                Export Payments CSV
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <span>Rows</span>
                <select aria-label="Rows per page"
                  className="h-9 rounded-md bg-card border border-border px-2 text-sm text-foreground"
                  value={paymentsPageSize}
                  onChange={(e) => setPaymentsPageSize(Number(e.target.value) || 25)}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span>
                  {filteredPayments.length === 0
                    ? '0 results'
                    : `${Math.min((paymentsPage - 1) * paymentsPageSize + 1, filteredPayments.length)}-${Math.min(paymentsPage * paymentsPageSize, filteredPayments.length)} of ${filteredPayments.length}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={paymentsPage <= 1}
                  onClick={() => setPaymentsPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span>
                  Page {Math.min(Math.max(1, paymentsPage), paymentsPageCount)} of {paymentsPageCount}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={paymentsPage >= paymentsPageCount}
                  onClick={() => setPaymentsPage((p) => Math.min(paymentsPageCount, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
            <div className="bg-card border border-border rounded-lg overflow-hidden">
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Table">
                <table className="w-full text-xs">
                  <thead className="bg-muted/40 text-muted-foreground border-b border-border">
                    <tr>
                      <th className="text-left px-6 py-3 font-medium">Order ID</th>
                      <th className="text-left px-6 py-3 font-medium">Customer</th>
                      <th className="text-right px-6 py-3 font-medium">Amount</th>
                      <th className="text-left px-6 py-3 font-medium">Method</th>
                      <th className="text-left px-6 py-3 font-medium">Transaction ID</th>
                      <th className="text-left px-6 py-3 font-medium">Status</th>
                      <th className="text-left px-6 py-3 font-medium">Paid At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedPayments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-8 text-center text-muted-foreground">
                          {isLoading ? 'Loading payments...' : 'No received payments found.'}
                        </td>
                      </tr>
                    ) : (
                      paginatedPayments.map((p) => (
                        <tr key={p.id} className="border-t border-border">
                          <td className="px-6 py-3 text-foreground whitespace-nowrap">{p.order_id || '-'}</td>
                          <td className="px-6 py-3 text-foreground whitespace-nowrap">{customerNameByOrder[String(p.order_id || '')] || '-'}</td>
                        <td className="px-6 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(Number(p.amount || 0))}</td>
                          <td className="px-6 py-3 text-foreground">{p.method || '-'}</td>
                          <td className="px-6 py-3 text-foreground">{p.transaction_id || '-'}</td>
                          <td className="px-6 py-3 text-foreground">{p.status || '-'}</td>
                          <td className="px-6 py-3 text-foreground whitespace-nowrap">
                            {p.created_at ? toLocalDay(p.created_at) : '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
  );
}
