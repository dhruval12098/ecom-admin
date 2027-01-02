import { toLocalDay } from './local-time';

export type ReportItem = { product_name?: string | null; variant_name?: string | null; unit_price?: number; quantity?: number; total_price?: number; tax_percent?: number | string | null; vat_amount?: number | string | null };
export type ReportOrder = {
  id: number; order_code?: string | null; order_number?: string | null; status?: string | null; created_at?: string | null; customer_name?: string | null; customer_phone?: string | null;
  subtotal?: number; tax_amount?: number; shipping_fee?: number; discount_amount?: number; total_amount?: number; items?: ReportItem[];
};
export type Payment = { id: number; order_id: number | null; customer_name?: string | null; amount: number; method?: string | null; transaction_id?: string | null; status?: string | null; created_at?: string | null };
export type VatRow = { label: string; orders: number; turnover: number; vat6: number; vat12: number; vat21: number; other: number; totalVat: number };

const COUNTED = ['confirmed', 'preparing', 'out for delivery', 'delivered'];
const RECEIVED = ['paid', 'success', 'succeeded', 'captured', 'completed', 'confirmed'];
export const counted = (orders: ReportOrder[]) => orders.filter(({ status }) => COUNTED.includes(String(status || '').toLowerCase()));
export const received = (payments: Payment[]) => payments.filter(({ status }) => RECEIVED.includes(String(status || '').toLowerCase()));

const number = (value: unknown) => Number(value) || 0;
/** Since prices include VAT every item has its own amount. Before that the VAT came on top of the price. */
const isIncluded = (item: ReportItem) => item.vat_amount !== null && item.vat_amount !== undefined;
const vatOf = (item: ReportItem) => (isIncluded(item) ? number(item.vat_amount) : number(item.total_price) * (number(item.tax_percent) / 100));

export const vatRow = (label: string, orders: ReportOrder[]): VatRow => {
  const row = { label, orders: orders.length, turnover: 0, vat6: 0, vat12: 0, vat21: 0, other: 0, totalVat: 0 };
  for (const order of orders) {
    row.turnover += number(order.total_amount);
    for (const item of order.items || []) {
      const vat = vatOf(item);
      const rate = number(item.tax_percent);
      if (rate === 6) row.vat6 += vat; else if (rate === 12) row.vat12 += vat; else if (rate === 21) row.vat21 += vat; else row.other += vat;
      row.totalVat += vat;
    }
  }
  return row;
};
/** One line for each day or month that has orders. */
export const vatRows = (orders: ReportOrder[], by: 'day' | 'month') => {
  const groups = new Map<string, ReportOrder[]>();
  for (const order of orders) {
    if (!order.created_at) continue;
    const key = toLocalDay(order.created_at).slice(0, by === 'day' ? 10 : 7);
    groups.set(key, [...(groups.get(key) || []), order]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([key, list]) => vatRow(key, list));
};
/** The same, with a line of zeros for the days without orders. */
export const everyDay = (orders: ReportOrder[], from: string, to: string) => {
  const known = new Map(vatRows(orders, 'day').map((row) => [row.label, row]));
  const rows: VatRow[] = [];
  for (const day = new Date(`${from}T12:00:00Z`); day.toISOString().slice(0, 10) <= to; day.setUTCDate(day.getUTCDate() + 1)) {
    const key = day.toISOString().slice(0, 10);
    rows.push(known.get(key) || vatRow(key, []));
  }
  return rows;
};
export const sumOf = (rows: VatRow[]) => rows.reduce((sum, row) => ({
  label: 'Total', orders: sum.orders + row.orders, turnover: sum.turnover + row.turnover, vat6: sum.vat6 + row.vat6, vat12: sum.vat12 + row.vat12, vat21: sum.vat21 + row.vat21, other: sum.other + row.other, totalVat: sum.totalVat + row.totalVat
}), vatRow('Total', []));

export const summary = (orders: ReportOrder[]) => {
  const sum = (key: 'subtotal' | 'tax_amount' | 'shipping_fee' | 'discount_amount' | 'total_amount') => orders.reduce((total, order) => total + number(order[key]), 0);
  return { orders: orders.length, subtotal: sum('subtotal'), tax: sum('tax_amount'), shipping: sum('shipping_fee'), discount: sum('discount_amount'), total: sum('total_amount') };
};

export const soldProducts = (orders: ReportOrder[]) => orders.flatMap((order) => (order.items || []).map((item) => ({
  order: String(order.order_code || order.order_number || order.id), date: order.created_at ? toLocalDay(order.created_at) : '', customer: order.customer_name || '',
  product: item.product_name || '', variant: item.variant_name || '', quantity: number(item.quantity), price: number(item.unit_price), total: number(item.total_price),
  rate: number(item.tax_percent), vat: vatOf(item), gross: number(item.total_price) + (isIncluded(item) ? 0 : vatOf(item))
})));

export const lastDayOf = (month: string) => {
  const [year, at] = month.split('-').map(Number);
  return `${month}-${String(new Date(year, at, 0).getDate()).padStart(2, '0')}`;
};

type Cell = string | number | null | undefined;
const cell = (value: Cell) => {
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : value.toFixed(2);
  let text = String(value ?? '');
  // A name that starts like a formula must stay a name in Excel.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
export const toCsv = (header: string[], rows: Cell[][]) => [header, ...rows].map((row) => row.map(cell).join(',')).join('\n');

export const downloadCsv = (name: string, header: string[], rows: Cell[][]) => {
  // The first character tells Excel that é and € are written as UTF-8.
  const url = URL.createObjectURL(new Blob(['\ufeff', toCsv(header, rows)], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
};
export const VAT_HEADER = ['Date', 'Orders', 'Total Turnover', 'VAT 6%', 'VAT 12%', 'VAT 21%', 'Other VAT', 'Total VAT'];
export const vatCells = (row: VatRow) => [row.label, row.orders, ...[row.turnover, row.vat6, row.vat12, row.vat21, row.other, row.totalVat].map((value) => value.toFixed(2))];
