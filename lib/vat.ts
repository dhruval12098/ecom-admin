import { formatCurrency } from '@/lib/currency';
import { useApi } from '@/lib/use-api';

export type VatRate = { id: number; name: string; percentage: number; status: 'active' | 'inactive'; is_default: boolean; products: number; meals: number };

const NONE: VatRate[] = [];
export const rateName = ({ name, percentage }: Pick<VatRate, 'name' | 'percentage'>) => `${Number(percentage)}% · ${name}`;

/** The VAT inside a price that already includes it. */
export const includedVat = (price: number, percentage: number) => (price * percentage) / (100 + percentage);

/** All rates, and the one that belongs to a product. A product without its own rate uses the default one. */
export const useVatRates = () => {
  const { data: rates = NONE, ...rest } = useApi<VatRate[]>('/api/vat-rates');
  const rateOf = (id: string) => rates.find((rate) => String(rate.id) === id) || rates.find((rate) => rate.is_default);
  return { rates, rateOf, ...rest };
};

const cents = (amount: unknown) => Math.round(Number(amount || 0) * 100);
type OrderLines = {
  prices_include_vat?: boolean; subtotal?: unknown; discount_amount?: unknown;
  items?: { tax_percent?: unknown; total_price?: unknown; vat_amount?: unknown }[];
} | null;
/** The lines below the total of an order: [words, amount]. An order from before prices included VAT has none. */
export const vatLines = (order: OrderLines): [string, string][] => {
  if (!order?.prices_include_vat) return [];
  const subtotal = cents(order.subtotal);
  const kept = subtotal ? 1 - cents(order.discount_amount) / subtotal : 0;
  const groups = new Map<number, { gross: number; vat: number }>();
  for (const item of order.items || []) {
    const rate = Number(item.tax_percent || 0);
    const { gross = 0, vat = 0 } = groups.get(rate) || {};
    groups.set(rate, { gross: gross + cents(item.total_price) * kept, vat: vat + cents(item.vat_amount) });
  }
  return [...groups].sort(([a], [b]) => a - b)
    .map(([rate, { gross, vat }]) => [`Including ${rate}% VAT (on ${formatCurrency((Math.round(gross) - vat) / 100)})`, formatCurrency(vat / 100)]);
};
