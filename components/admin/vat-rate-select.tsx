'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { rateName, useVatRates } from '@/lib/vat';

/** Chooses a VAT rate from the list. `value` is the number of the rate, or '' for the default rate of the shop. */
export function VatRateSelect({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const { rates, rateOf, error } = useVatRates();
  const chosen = rateOf(value);
  // A rate that is switched off stays in the list of a product that still has it.
  const shown = rates.filter((rate) => rate.status === 'active' || rate === chosen);
  return (
    <>
      <Select value={chosen ? String(chosen.id) : ''} onValueChange={(next) => next && onChange(rateOf(next)?.is_default ? '' : next)} disabled={!rates.length}>
        <SelectTrigger id={id} className="w-full"><SelectValue placeholder={error ? 'Could not be loaded' : 'Loading…'} /></SelectTrigger>
        <SelectContent>{shown.map((rate) => <SelectItem key={rate.id} value={String(rate.id)}>{rateName(rate)}{rate.is_default ? ' (default)' : ''}</SelectItem>)}</SelectContent>
      </Select>
      {error && <p role="alert" className="mt-1.5 text-xs text-destructive">The VAT rates could not be loaded: {error}</p>}
    </>
  );
}
