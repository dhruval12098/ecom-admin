
import { formatCurrency } from '@/lib/currency';

export function SummaryCards({ summary }: { summary: { orders: number; subtotal: number; tax: number; shipping: number; discount: number; total: number } }) {
  const cards = [
    { label: 'Orders', value: summary.orders.toString() },
    { label: 'Subtotal', value: formatCurrency(summary.subtotal) },
    { label: 'Tax', value: formatCurrency(summary.tax) },
    { label: 'Shipping', value: formatCurrency(summary.shipping) },
    { label: 'Discounts', value: formatCurrency(summary.discount) },
    { label: 'Total', value: formatCurrency(summary.total) }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
      {cards.map((card) => (
        <div key={card.label} className="border border-border rounded-lg bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{card.label}</p>
          <p className="text-base font-semibold text-foreground">{card.value}</p>
        </div>
      ))}
    </div>
  );
}

export function OrderSummaryTable({
  rows
}: {
  rows: Array<{ label: string; turnover: number; vat6: number; vat12: number; vat21: number; totalVat: number }>;
}) {
  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Table">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-muted-foreground border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">Date</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">Total Turnover</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">VAT 6%</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">VAT 12%</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">VAT 21%</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">Total VAT</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-8 text-center text-muted-foreground">
                  No summary available.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.label} className="border-t border-border">
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.label}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.turnover)}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.vat6)}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.vat12)}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.vat21)}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.totalVat)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function OrderDetailTable({
  rows,
  isLoading
}: {
  rows: Array<any>;
  isLoading: boolean;
}) {
  const vatRates = Array.from(
    new Set(rows.flatMap((row) => Object.keys(row.vatBuckets || {}).map((r) => Number(r))))
  ).filter((r) => Number.isFinite(r)).sort((a, b) => a - b);
  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Table">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-muted-foreground border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">Order ID</th>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">Order Number</th>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">Customer</th>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">Phone</th>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">Date</th>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">Payment Method</th>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">Transaction ID</th>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">Payment Date</th>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">Payment Status</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">Tax</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">Discount</th>
              {vatRates.map((rate) => (
                <th key={`vat-${rate}`} className="text-right px-4 py-3 font-medium whitespace-nowrap">VAT {rate}%</th>
              ))}
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">Total VAT</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={13 + vatRates.length} className="px-6 py-8 text-center text-muted-foreground">
                  {isLoading ? 'Loading orders...' : 'No orders found.'}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.orderId} className="border-t border-border">
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.orderId}</td>
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.orderNumber || '-'}</td>
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.customer}</td>
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.phone}</td>
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.date}</td>
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.paymentMethod || '-'}</td>
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.transactionId || '-'}</td>
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.paymentDate || '-'}</td>
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.paymentStatus || '-'}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.tax || 0)}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.discount || 0)}</td>
                  {vatRates.map((rate) => (
                    <td key={`${row.orderId}-vat-${rate}`} className="px-4 py-3 text-right text-foreground whitespace-nowrap">
                      {formatCurrency(row.vatBuckets?.[rate] || 0)}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.vat || 0)}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.total || 0)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function BookkeepingTable({
  rows,
  mode
}: {
  rows: Array<{ date?: string; month?: string; turnover: number; vat6: number; vat12: number; vat21: number }>;
  mode: 'daily' | 'monthly';
}) {
  const label = mode === 'daily' ? 'Date' : 'Month';
  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Table">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-muted-foreground border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-medium whitespace-nowrap">{label}</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">Total Sales</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">VAT 6%</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">VAT 12%</th>
              <th className="text-right px-4 py-3 font-medium whitespace-nowrap">VAT 21%</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                  No bookkeeping data found.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.date || row.month} className="border-t border-border">
                  <td className="px-4 py-3 text-foreground whitespace-nowrap">{row.date || row.month}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.turnover)}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.vat6)}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.vat12)}</td>
                  <td className="px-4 py-3 text-right text-foreground whitespace-nowrap">{formatCurrency(row.vat21)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
