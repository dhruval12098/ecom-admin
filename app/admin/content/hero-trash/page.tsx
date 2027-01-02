'use client';

import Link from 'next/link';
import { showError } from '@/lib/show-error';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { askFirst } from '@/components/ui/ask-first';
import { Checkbox } from '@/components/ui/checkbox';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { readApi } from '@/lib/api-client';
import { moveImagesToBin } from '@/lib/image-trash';
import { loadUsedPictures } from '@/lib/used-pictures';

type StorageImage = {
  name: string;
  publicUrl: string;
  createdAt: string;
};

export default function HeroTrashPage() {
  const { toast } = useToast();
  const [images, setImages] = useState<StorageImage[]>([]);
  const [usedUrls, setUsedUrls] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    // Without both lists we cannot tell which images are unused, so show none.
    Promise.all([loadUsedPictures(), readApi('/api/storage/images?prefix=hero-folder')])
      .then(([used, all]) => {
        setUsedUrls(used);
        setImages(all);
      })
      .catch((error) => showError('Failed to load hero storage', error))
      .finally(() => setIsLoading(false));
  }, []);

  const unusedImages = useMemo(
    () => images.filter((img) => !usedUrls.has(img.name)),
    [images, usedUrls]
  );

  const allSelected = unusedImages.length > 0 && unusedImages.every((img) => selected[img.name]);

  const toggleAll = () => {
    if (allSelected) {
      setSelected({});
    } else {
      const next: Record<string, boolean> = {};
      unusedImages.forEach((img) => {
        next[img.name] = true;
      });
      setSelected(next);
    }
  };

  const handleDelete = async () => {
    const paths = unusedImages.filter((img) => selected[img.name]).map((img) => img.name);
    if (paths.length === 0) {
      toast({
        title: 'No selection',
        description: 'Select at least one image to delete.',
      });
      return;
    }
    if (!(await askFirst({
      title: `Move ${paths.length} picture${paths.length === 1 ? '' : 's'} to the recycle bin?`, text: 'You can put them back from the Recycle Bin page.', yes: 'Move to recycle bin', isDanger: true
    }))) return;

    try {
      setIsDeleting(true);
      const failed = await moveImagesToBin(paths, (moved) =>
        setImages((prev) => prev.filter((img) => !moved.includes(img.name)))
      );
      setSelected({});
      toast({
        title: failed ? 'Some images were not moved' : 'Moved to recycle bin',
        description: failed
          ? `${failed} image(s) could not be moved. Please try again.`
          : 'You can restore them from the Storage Trash page.',
        variant: failed ? 'destructive' : 'default'
      });
    } catch (error: any) {
      toast({
        title: 'Delete failed',
        description: error?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button aria-label="Back" variant="outline" size="icon" asChild>
          <Link href="/admin/content?tab=hero">
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Hero Banner Trash</h1>
          <p className="text-muted-foreground text-sm mt-1">Move unused hero images to the recycle bin.</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          {unusedImages.length} unused image{unusedImages.length === 1 ? '' : 's'}
        </div>
        <Button variant="destructive" onClick={handleDelete} disabled={isDeleting || unusedImages.length === 0}>
          <Trash2 className="w-4 h-4 mr-2" />
          Delete Selected
        </Button>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="px-4 py-3 text-left">
                  <Checkbox aria-label="Select all unused pictures" disabled={!unusedImages.length} checked={allSelected} onCheckedChange={toggleAll} />
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-foreground">Preview</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-foreground">File</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-foreground">Created</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-sm text-muted-foreground">
                    Loading images...
                  </td>
                </tr>
              )}
              {!isLoading && unusedImages.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-sm text-muted-foreground">
                    No unused hero images found.
                  </td>
                </tr>
              )}
              {!isLoading && unusedImages.map((img) => (
                <tr key={img.name} className="border-b border-border hover:bg-muted/30 transition">
                  <td className="px-4 py-3">
                    <Checkbox
                      aria-label={`Select ${img.name}`}
                      checked={Boolean(selected[img.name])}
                      onCheckedChange={(checked) =>
                        setSelected((prev) => ({ ...prev, [img.name]: Boolean(checked) }))
                      }
                    />
                  </td>
                  <td className="px-4 py-3">
                    <img src={img.publicUrl} alt={img.name} className="w-20 h-12 object-cover rounded-md border" />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{img.name}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {img.createdAt ? new Date(img.createdAt).toLocaleString() : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
