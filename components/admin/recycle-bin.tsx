'use client';

import { useCallback, useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { fetchTrashedImages, restoreImages, type TrashedImage } from '@/lib/image-trash';

type RecycleBinProps = {
  /** Change this number to load the list again. */
  refreshKey: number;
  onRestored: () => void;
};

export function RecycleBin({ refreshKey, onRestored }: RecycleBinProps) {
  const { toast } = useToast();
  const [images, setImages] = useState<TrashedImage[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isRestoring, setIsRestoring] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setIsLoading(true);
      setError('');
      setImages(await fetchTrashedImages());
      setSelected(new Set());
    } catch (err: any) {
      setError(err?.message || 'Unable to load the recycle bin.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const allSelected = images.length > 0 && selected.size === images.length;

  const toggle = (name: string, checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(name);
      else next.delete(name);
      return next;
    });

  const handleRestore = async () => {
    try {
      setIsRestoring(true);
      const failed = await restoreImages([...selected]);
      toast({
        title: failed ? 'Some images were not restored' : 'Restored',
        description: failed ? `${failed} image(s) could not be restored.` : 'Images are back in their original place.',
        variant: failed ? 'destructive' : 'default'
      });
      onRestored();
    } catch (err: any) {
      toast({ title: 'Restore failed', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setIsRestoring(false);
      load();
    }
  };

  return (
    <section aria-labelledby="recycle-bin-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="recycle-bin-title" className="text-xl font-semibold text-foreground">Recycle Bin</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Deleted images stay here. Restoring puts them back where they were.
          </p>
        </div>
        <Button onClick={handleRestore} disabled={isRestoring || selected.size === 0}>
          <RotateCcw className="w-4 h-4 mr-2" />
          {isRestoring ? 'Restoring...' : `Restore Selected (${selected.size})`}
        </Button>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-x-auto shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th className="px-4 py-3 text-left">
                <Checkbox
                  aria-label="Select all deleted images"
                  checked={allSelected}
                  onCheckedChange={(checked) =>
                    setSelected(checked ? new Set(images.map((img) => img.name)) : new Set())
                  }
                />
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-foreground">Preview</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-foreground">File</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-foreground">Deleted</th>
            </tr>
          </thead>
          <tbody>
            {(isLoading || error || images.length === 0) && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-sm text-muted-foreground">
                  {isLoading ? 'Loading recycle bin...' : error || 'The recycle bin is empty.'}
                </td>
              </tr>
            )}
            {!isLoading && !error && images.map((img) => (
              <tr key={img.name} className="border-b border-border hover:bg-muted/30 transition">
                <td className="px-4 py-3">
                  <Checkbox
                    aria-label={`Select ${img.originalPath}`}
                    checked={selected.has(img.name)}
                    onCheckedChange={(checked) => toggle(img.name, Boolean(checked))}
                  />
                </td>
                <td className="px-4 py-3">
                  <img
                    src={img.publicUrl}
                    alt={img.originalPath}
                    loading="lazy"
                    className="w-20 h-12 object-cover rounded-md border"
                  />
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{img.originalPath}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(img.deletedAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
