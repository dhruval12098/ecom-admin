'use client';

import { useCallback, useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { readApi } from '@/lib/api-client';
import { showError } from '@/lib/show-error';

type DeletedProduct = { id: number; kind: 'product' | 'special'; name: string; image_url: string | null; deleted_at: string };

/** Deleted products and meals, complete with their sizes and pictures, ready to be put back. */
export function DeletedProducts() {
  const { toast } = useToast();
  const [items, setItems] = useState<DeletedProduct[] | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(
    () => readApi('/api/deleted-products')
      .then((found) => {
        setItems(found ?? []);
        setError('');
      })
      .catch((reason: Error) => setError(reason.message)),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  const restore = async (item: DeletedProduct) => {
    setBusyId(item.id);
    try {
      await readApi(`/api/deleted-products/${item.id}/restore`, 'POST');
      toast({ title: 'Restored', description: `${item.name} is back, with its sizes and pictures.` });
      await load();
    } catch (err) {
      showError('Product was not restored', err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-labelledby="deleted-products-title" className="space-y-3">
      <div>
        <h2 id="deleted-products-title" className="text-xl font-semibold text-foreground">Deleted Products</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Deleted products stay here with their sizes, pictures and reviews. Their pictures are not cleaned up.
        </p>
      </div>
      <div className="bg-card border border-border rounded-lg overflow-x-auto shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              {['Preview', 'Product', 'Deleted', 'Action'].map((title) => (
                <th key={title} className="px-4 py-3 text-left text-xs font-semibold text-foreground">{title}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(error || !items?.length) && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-sm text-muted-foreground">
                  {error || (items ? 'No deleted products.' : 'Loading deleted products...')}
                </td>
              </tr>
            )}
            {!error && items?.map((item) => (
              <tr key={item.id} className="border-b border-border hover:bg-muted/30 transition">
                <td className="px-4 py-3">
                  {item.image_url ? (
                    <img src={item.image_url} alt="" loading="lazy" className="w-20 h-12 object-cover rounded-md border" />
                  ) : <span className="text-xs text-muted-foreground">No picture</span>}
                </td>
                <td className="px-4 py-3 font-medium text-foreground">
                  {item.name}
                  {item.kind === 'special' && <span className="ml-2 text-xs text-muted-foreground">Meal</span>}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(item.deleted_at).toLocaleString()}</td>
                <td className="px-4 py-3">
                  <Button size="sm" variant="outline" aria-label={`Restore ${item.name}`} disabled={busyId !== null} onClick={() => restore(item)}>
                    <RotateCcw className="w-4 h-4 mr-2" />
                    {busyId === item.id ? 'Restoring...' : 'Restore'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
