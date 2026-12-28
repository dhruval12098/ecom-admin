'use client';

import { useState, type ReactNode } from 'react';
import { Pager } from '@/components/admin/pager';
import { Figures } from '@/components/admin/panel';
import { StatusBadge } from '@/components/admin/status-badge';
import { TableState } from '@/components/admin/table-state';
import { formatCurrency } from '@/lib/currency';
import { toLocalDay } from '@/lib/local-time';
import { sumOf, summary, vatRow, type Payment, type ReportOrder, type VatRow } from '@/lib/reports';

const HEAD = 'border-y border-border bg-muted text-left text-xs text-muted-foreground [&>th]:whitespace-nowrap [&>th]:px-4 [&>th]:py-2 [&>th]:font-medium';
const ROW = 'border-b border-border last:border-0 hover:bg-muted [&>td]:whitespace-nowrap [&>td]:px-4 [&>td]:py-2.5';
const RIGHT = '!text-right tabular-nums';
const PAGE_SIZE = 25;

export type Load = { isLoading: boolean; error?: string; reload: () => void };

export function Scroll({ label, children }: { label: string; children: ReactNode }) {
  return <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={label}><table className="w-full text-[13px]">{children}</table></div>;
}

export function DateField({ label, type = 'date', value, onChange, max }: { label: string; type?: 'date' | 'month'; value: string; onChange: (value: string) => void; max?: string }) {
  return (
    <label className="text-xs font-medium text-muted-foreground">
      {label}
      <input type={type} value={value} max={max} onChange={(event) => onChange(event.target.value)} className="mt-1 block h-9 rounded-md border border-input bg-card px-3 text-sm font-normal text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30" />
    </label>
  );
}

export function SalesFigures({ orders, isLoading }: { orders: ReportOrder[]; isLoading: boolean }) {
  const sum = summary(orders);
  return (
    <Figures
      isLoading={isLoading}
      figures={[
        { label: 'Orders', value: String(sum.orders) },
        { label: 'Products', value: formatCurrency(sum.subtotal) },
        { label: 'VAT', value: formatCurrency(sum.tax) },
        { label: 'Delivery', value: formatCurrency(sum.shipping) },
        { label: 'Discounts', value: formatCurrency(sum.discount) },
        { label: 'Total', value: formatCurrency(sum.total) }
      ]}
    />
  );
}

/** Turnover and VAT for each day or month, with the total below. */
export function VatTable({ rows, first, load }: { rows: VatRow[]; first: 'Date' | 'Month'; load: Load }) {
  const total = sumOf(rows);
  const hasOther = total.other > 0;
  const money = (row: VatRow) => [row.turnover, row.vat6, row.vat12, row.vat21, ...(hasOther ? [row.other] : []), row.totalVat];
  return (
    <Scroll label="Turnover and VAT">
      <thead><tr className={HEAD}><th>{first}</th><th className={RIGHT}>Orders</th><th className={RIGHT}>Turnover</th><th className={RIGHT}>VAT 6%</th><th className={RIGHT}>VAT 12%</th><th className={RIGHT}>VAT 21%</th>{hasOther && <th className={RIGHT}>Other VAT</th>}<th className={RIGHT}>Total VAT</th></tr></thead>
      <tbody>
        <TableState columns={hasOther ? 8 : 7} rows={5} isLoading={load.isLoading} error={load.error} isEmpty={rows.length === 0} empty="No orders in this period." onRetry={load.reload} />
        {rows.map((row) => (
          <tr key={row.label} className={ROW}><td>{row.label}</td><td className={RIGHT}>{row.orders}</td>{money(row).map((value, at) => <td key={at} className={RIGHT}>{formatCurrency(value)}</td>)}</tr>
        ))}
      </tbody>
      {rows.length > 1 && (
        <tfoot><tr className="border-t border-border bg-muted font-semibold [&>td]:whitespace-nowrap [&>td]:px-4 [&>td]:py-2.5"><td>Total</td><td className={RIGHT}>{total.orders}</td>{money(total).map((value, at) => <td key={at} className={RIGHT}>{formatCurrency(value)}</td>)}</tr></tfoot>
      )}
    </Scroll>
  );
}

const usePages = <T,>(rows: T[]) => {
  const [wanted, setPage] = useState(1);
  const page = Math.min(wanted, Math.max(1, Math.ceil(rows.length / PAGE_SIZE)));
  return { page, setPage, shown: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) };
};

export function OrdersTable({ orders, payments, load }: { orders: ReportOrder[]; payments: Payment[]; load: Load }) {
  const { page, setPage, shown } = usePages(orders);
  const paymentOf = new Map([...payments].reverse().map((payment) => [String(payment.order_id), payment]));
  return (
    <>
      <Scroll label="Orders of this day">
        <thead><tr className={HEAD}><th>Order</th><th>Customer</th><th>Phone</th><th>Paid with</th><th>Transaction ID</th><th>Payment</th><th>Payment date</th><th className={RIGHT}>Discount</th><th className={RIGHT}>VAT</th><th className={RIGHT}>Total</th></tr></thead>
        <tbody>
          <TableState columns={10} rows={6} isLoading={load.isLoading} error={load.error} isEmpty={orders.length === 0} empty="No orders on this day." onRetry={load.reload} />
          {shown.map((order) => {
            const payment = paymentOf.get(String(order.id));
            return (
              <tr key={order.id} className={ROW}>
                <td className="font-medium">{order.order_code || order.order_number || order.id}</td>
                <td>{order.customer_name || '–'}</td>
                <td>{order.customer_phone || '–'}</td>
                <td>{payment?.method || '–'}</td>
                <td>{payment?.transaction_id || '–'}</td>
                <td>{payment?.status ? <StatusBadge>{payment.status}</StatusBadge> : '–'}</td>
                <td>{payment?.created_at ? toLocalDay(payment.created_at) : '–'}</td>
                <td className={RIGHT}>{formatCurrency(Number(order.discount_amount || 0))}</td>
                <td className={RIGHT}>{formatCurrency(vatRow('', [order]).totalVat)}</td>
                <td className={RIGHT}>{formatCurrency(Number(order.total_amount || 0))}</td>
              </tr>
            );
          })}
        </tbody>
      </Scroll>
      {orders.length > PAGE_SIZE && <Pager page={page} pageSize={PAGE_SIZE} total={orders.length} onPage={setPage} />}
    </>
  );
}

export function PaymentsTable({ payments, load }: { payments: Payment[]; load: Load }) {
  const { page, setPage, shown } = usePages(payments);
  return (
    <>
      <Scroll label="Payments received">
        <thead><tr className={HEAD}><th>Order</th><th>Customer</th><th>Paid with</th><th>Transaction ID</th><th>Status</th><th>Date</th><th className={RIGHT}>Amount</th></tr></thead>
        <tbody>
          <TableState columns={7} rows={6} isLoading={load.isLoading} error={load.error} isEmpty={payments.length === 0} empty="No payments received in this period." onRetry={load.reload} />
          {shown.map((payment) => (
            <tr key={payment.id} className={ROW}>
              <td className="font-medium">{payment.order_id || '–'}</td><td>{payment.customer_name || '–'}</td><td>{payment.method || '–'}</td><td>{payment.transaction_id || '–'}</td>
              <td><StatusBadge>{payment.status || 'Paid'}</StatusBadge></td><td>{payment.created_at ? toLocalDay(payment.created_at) : '–'}</td><td className={RIGHT}>{formatCurrency(Number(payment.amount || 0))}</td>
            </tr>
          ))}
        </tbody>
      </Scroll>
      {payments.length > PAGE_SIZE && <Pager page={page} pageSize={PAGE_SIZE} total={payments.length} onPage={setPage} />}
    </>
  );
}
