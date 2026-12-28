'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { Choice, Figures, Panel } from '@/components/admin/panel';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/currency';
import { toLocalDay } from '@/lib/local-time';
import { counted, downloadCsv, everyDay, lastDayOf, received, soldProducts, sumOf, VAT_HEADER, vatCells, vatRow, vatRows, type Payment, type ReportOrder } from '@/lib/reports';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { DateField, OrdersTable, PaymentsTable, SalesFigures, VatTable } from './_components/report-parts';

const NO_ORDERS: ReportOrder[] = [];
const NO_PAYMENTS: Payment[] = [];
const REPORTS = {
  daily: { name: 'Daily Sales', text: 'Everything sold on one day.', page: Daily },
  monthly: { name: 'Monthly Sales', text: 'Turnover and VAT for each day of a month.', page: Monthly },
  bookkeeping: { name: 'Bookkeeping', text: 'Turnover and VAT for your accountant, for any period.', page: Bookkeeping },
  payments: { name: 'Payments Received', text: 'The money that came in.', page: Payments }
};
type Report = keyof typeof REPORTS;

const today = () => toLocalDay();
const thisMonth = () => today().slice(0, 7);

export default function ReportsPage() {
  const [report, setReport] = useState<Report>('daily');
  const { text, page: Page } = REPORTS[report];
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Reports</h1>
        <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      </div>
      <div className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border" role="group" aria-label="Report">
        {(Object.keys(REPORTS) as Report[]).map((key) => (
          <button
            key={key} type="button" aria-pressed={report === key} onClick={() => setReport(key)}
            className={cn('whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors', report === key ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}
          >
            {REPORTS[key].name}
          </button>
        ))}
      </div>
      <Page />
    </div>
  );
}

/** Orders of a period that count as a sale. */
const useSales = (from: string, to: string) => {
  const { data = NO_ORDERS, isLoading, error, reload } = useApi<ReportOrder[]>(from && to && from <= to ? `/api/reports/orders?from=${from}&to=${to}` : null);
  return { orders: useMemo(() => counted(data), [data]), load: { isLoading, error, reload } };
};

function Bar({ children, actions }: { children: ReactNode; actions: ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-3"><div className="flex flex-wrap items-end gap-3">{children}</div><div className="flex flex-wrap gap-2">{actions}</div></div>;
}
function Export({ children, onClick, disabled, variant = 'outline' }: { children: string; onClick: () => void; disabled: boolean; variant?: 'default' | 'outline' }) {
  return <Button variant={variant} onClick={onClick} disabled={disabled}><Download /> {children}</Button>;
}
const Rule = () => <p className="text-[13px] text-muted-foreground">Counts orders that are confirmed, preparing, out for delivery or delivered. Pending and cancelled orders are left out.</p>;

function Daily() {
  const [day, setDay] = useState(today);
  const { orders, load } = useSales(day, day);
  const { data: payments = NO_PAYMENTS } = useApi<Payment[]>('/api/payments');
  const isEmpty = orders.length === 0;
  return (
    <>
      <Bar
        actions={<>
          <Export disabled={isEmpty} onClick={() => downloadCsv(`daily-summary-${day}.csv`, VAT_HEADER, [vatCells(vatRow(day, orders))])}>Export Daily Summary CSV</Export>
          <Export
            variant="default" disabled={isEmpty}
            onClick={() => downloadCsv(
              `daily-sold-products-${day}.csv`,
              ['Order ID', 'Date', 'Customer', 'Product', 'Variant', 'Qty', 'Unit Price', 'Line Total', 'Tax Rate %', 'Tax', 'Gross'],
              soldProducts(orders).map((line) => [line.order, line.date, line.customer, line.product, line.variant, line.quantity, ...[line.price, line.total, line.rate, line.vat, line.total + line.vat].map((value) => value.toFixed(2))])
            )}
          >
            Export Detailed CSV
          </Export>
        </>}
      >
        <DateField label="Day" value={day} max={today()} onChange={(value) => setDay(value || today())} />
      </Bar>
      <SalesFigures orders={orders} isLoading={load.isLoading} />
      <Panel title="VAT"><VatTable first="Date" rows={isEmpty ? [] : [vatRow(day, orders)]} load={load} /></Panel>
      <Panel title="Orders"><OrdersTable orders={orders} payments={payments} load={load} /></Panel>
      <Rule />
    </>
  );
}

function Monthly() {
  const [from, setFrom] = useState(thisMonth);
  const [to, setTo] = useState(thisMonth);
  const [first, last] = [`${from}-01`, lastDayOf(to < from ? from : to)];
  const { orders, load } = useSales(first, last);
  const rows = useMemo(() => vatRows(orders, 'day'), [orders]);
  return (
    <>
      <Bar
        actions={<>
          <Export disabled={load.isLoading || Boolean(load.error)} onClick={() => downloadCsv(`every-day-${first}-to-${last}.csv`, VAT_HEADER, everyDay(orders, first, last).map(vatCells))}>Export Every Day CSV</Export>
          <Export variant="default" disabled={rows.length === 0} onClick={() => downloadCsv(`monthly-summary-${from === to ? from : `${from}-to-${to}`}.csv`, VAT_HEADER, [...rows, sumOf(rows)].map(vatCells))}>Export Monthly Summary CSV</Export>
        </>}
      >
        <DateField label="From month" type="month" value={from} max={thisMonth()} onChange={(value) => { const month = value || thisMonth(); setFrom(month); if (to < month) setTo(month); }} />
        <DateField label="To month" type="month" value={to} max={thisMonth()} onChange={(value) => { const month = value || thisMonth(); setTo(month); if (month < from) setFrom(month); }} />
      </Bar>
      <SalesFigures orders={orders} isLoading={load.isLoading} />
      <Panel title="Turnover and VAT by day"><VatTable first="Date" rows={rows} load={load} /></Panel>
      <Rule />
    </>
  );
}

function Bookkeeping() {
  const [from, setFrom] = useState(() => `${thisMonth().slice(0, 4)}-01-01`);
  const [to, setTo] = useState(today);
  const [by, setBy] = useState<'day' | 'month'>('month');
  const { orders, load } = useSales(from, to);
  const rows = useMemo(() => vatRows(orders, by), [orders, by]);
  return (
    <>
      <Bar actions={<Export variant="default" disabled={rows.length === 0} onClick={() => downloadCsv(`bookkeeping-${from}-to-${to}.csv`, VAT_HEADER, [...rows, sumOf(rows)].map(vatCells))}>Export Bookkeeping CSV</Export>}>
        <DateField label="From" value={from} max={to} onChange={(value) => value && setFrom(value)} />
        <DateField label="To" value={to} max={today()} onChange={(value) => { if (!value) return; setTo(value); if (value < from) setFrom(value); }} />
        <Choice label="Group by" value={by} options={[['month', 'Monthly'], ['day', 'Daily']]} onChange={setBy} />
      </Bar>
      <Panel title={by === 'month' ? 'Turnover and VAT by month' : 'Turnover and VAT by day'}><VatTable first={by === 'month' ? 'Month' : 'Date'} rows={rows} load={load} /></Panel>
      <Rule />
    </>
  );
}

function Payments() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { data = NO_PAYMENTS, isLoading, error, reload } = useApi<Payment[]>('/api/payments');
  const payments = useMemo(() => received(data).filter(({ created_at: at }) => {
    const day = at ? toLocalDay(at) : '';
    return (!from || day >= from) && (!to || (day && day <= to));
  }), [data, from, to]);
  return (
    <>
      <Bar
        actions={
          <Export
            variant="default" disabled={payments.length === 0}
            onClick={() => downloadCsv('payments-received.csv', ['Order ID', 'Customer', 'Amount', 'Method', 'Transaction ID', 'Status', 'Paid At'],
              payments.map((payment) => [payment.order_id, payment.customer_name, Number(payment.amount || 0).toFixed(2), payment.method, payment.transaction_id, payment.status, payment.created_at ? toLocalDay(payment.created_at) : '']))}
          >
            Export Payments CSV
          </Export>
        }
      >
        <DateField label="From" value={from} onChange={setFrom} />
        <DateField label="To" value={to} onChange={setTo} />
      </Bar>
      <Figures isLoading={isLoading} figures={[{ label: 'Payments', value: String(payments.length) }, { label: 'Received', value: formatCurrency(payments.reduce((sum, { amount }) => sum + Number(amount || 0), 0)) }]} />
      <Panel title="Payments" hint={from || to ? undefined : 'Of all time. Choose a date to see less.'}><PaymentsTable payments={payments} load={{ isLoading, error, reload }} /></Panel>
    </>
  );
}
