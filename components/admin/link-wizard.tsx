'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { API_BASE_URL, apiFetch } from '@/lib/api-client';
import { showError } from '@/lib/show-error';

interface Choice {
  id: number;
  name: string;
  slug?: string;
  subcategories?: Choice[];
  products?: Choice[];
  variants?: Choice[];
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Gets the address of the chosen product in the shop. */
  onApply: (link: string) => void;
}

const LEVELS = [
  { name: 'Category', below: 'subcategories' },
  { name: 'Subcategory', below: 'products' },
  { name: 'Product', below: 'variants' },
  { name: 'Variant', below: null }
] as const;

/** Picks a product, and a variant if it has any, for the link of a banner or trend. */
export function LinkWizard({ open, onOpenChange, title, onApply }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <Steps onClose={() => onOpenChange(false)} onApply={onApply} />
      </DialogContent>
    </Dialog>
  );
}

function Steps({ onClose, onApply }: { onClose: () => void; onApply: Props['onApply'] }) {
  const [catalog, setCatalog] = useState<Choice[] | null>(null);
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState<Choice[]>([]);

  useEffect(() => {
    apiFetch(`${API_BASE_URL}/api/categories?includeInactive=true&includeEmpty=true`)
      .then((response) => response.json())
      .then((result) => {
        if (!result.success) throw new Error(result.error);
        setCatalog(result.data);
      })
      .catch((error) => {
        setCatalog([]);
        showError('Could not load the products', error);
      });
  }, []);

  const optionsAt = (level: number) => {
    if (level === 0) return catalog ?? [];
    const { below } = LEVELS[level - 1];
    return (below && chosen[level - 1]?.[below]) || [];
  };
  const last = chosen[2]?.variants?.length ? 3 : 2;
  const options = optionsAt(step);

  const applyLink = () => {
    const [category, subcategory, product, variant] = chosen;
    const link = `/${category.slug}/${subcategory.slug}/${product.slug || product.id}`;
    onApply(variant ? `${link}?variant=${variant.id}` : link);
    onClose();
  };

  return (
    <>
      <div className="text-xs text-muted-foreground">Step {step + 1} of {last + 1}</div>
      <div className="mt-4 space-y-2">
        <div className="text-sm font-medium">Choose {LEVELS[step].name}</div>
        {catalog === null && <p className="text-sm text-muted-foreground">Loading...</p>}
        {catalog !== null && options.length === 0 && <p className="text-sm text-muted-foreground">Nothing to choose here.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={chosen[step]?.id === option.id}
              className={`px-3 py-2 rounded-md border text-left ${chosen[step]?.id === option.id ? 'border-primary bg-primary/10' : 'border-border'}`}
              onClick={() => setChosen([...chosen.slice(0, step), option])}
            >
              {option.name}
            </button>
          ))}
        </div>
      </div>
      <DialogFooter className="mt-4">
        <div className="flex justify-between w-full">
          <Button type="button" variant="outline" onClick={() => setStep(step - 1)} disabled={step === 0}>
            Back
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            {step === last ? (
              <Button type="button" onClick={applyLink} disabled={!chosen[step]}>
                Use Link
              </Button>
            ) : (
              <Button type="button" onClick={() => setStep(step + 1)} disabled={!chosen[step]}>
                Next
              </Button>
            )}
          </div>
        </div>
      </DialogFooter>
    </>
  );
}
