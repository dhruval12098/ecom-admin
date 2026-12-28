'use client';

import { useState, type FormEvent } from 'react';
import { Boxes } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { API_BASE_URL, apiFetch } from '@/lib/api-client';
import { showError } from '@/lib/show-error';

/** The backend changes at most this many products in one request. */
const MOST_AT_ONCE = 200;
const products = (count: number) => `${count} product${count === 1 ? '' : 's'}`;

/** Button with a window that gives all chosen products the same stock. */
export function StockDialog({ ids, disabled, onDone }: { ids: number[]; disabled?: boolean; onDone: () => void }) {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [stock, setStock] = useState('10');
  const [isBusy, setIsBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsBusy(true);
    let changed = 0;
    try {
      for (let from = 0; from < ids.length; from += MOST_AT_ONCE) {
        const response = await apiFetch(`${API_BASE_URL}/api/inventory/bulk`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: ids.slice(from, from + MOST_AT_ONCE), stock: Number(stock) })
        });
        const result = await response.json();
        if (!result.success) throw new Error(result.error || 'The server refused this.');
        changed += result.data.changed.length;
      }
      toast({ title: 'Stock saved', description: `${products(changed)} now ${changed === 1 ? 'has' : 'have'} ${Number(stock)} in stock.` });
      setIsOpen(false);
      onDone();
    } catch (problem) {
      showError(changed ? `Only ${products(changed)} changed` : 'Not changed', problem);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!isBusy) { setIsOpen(open); setStock('10'); } }}>
      <DialogTrigger asChild><Button size="sm" variant="outline" disabled={disabled}><Boxes /> Change stock</Button></DialogTrigger>
      {/* A click beside the window does not throw away what was typed. */}
      <DialogContent onInteractOutside={(event) => event.preventDefault()}>
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>Change stock of {products(ids.length)}</DialogTitle>
            <DialogDescription>All of them get this number, and it replaces the old one. Of a product with variants, every variant gets it.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="bulk-stock">New stock</Label>
            <Input id="bulk-stock" type="number" min={0} max={100000} step={1} required value={stock} onChange={(event) => setStock(event.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isBusy} onClick={() => setIsOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isBusy}>{isBusy ? 'Saving…' : 'Save stock'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
