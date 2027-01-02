'use client';

import { useEffect, useMemo, useState } from 'react';
import { DeletedProducts } from '@/components/admin/deleted-products';
import { RecycleBin } from '@/components/admin/recycle-bin';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { readApi } from '@/lib/api-client';
import { moveImagesToBin } from '@/lib/image-trash';
import { loadUsedPictures } from '@/lib/used-pictures';
import { showError } from '@/lib/show-error';

type StorageImage = {
  name: string;
  publicUrl: string;
  createdAt: string;
};

type SectionKey =
  | 'hero'
  | 'products-main'
  | 'products-gallery'
  | 'special-products-main'
  | 'special-categories'
  | 'special-subcategories'
  | 'categories'
  | 'subcategories'
  | 'about-story'
  | 'founders'
  | 'leadership'
  | 'trends';

type SectionState = {
  images: StorageImage[];
  usedUrls: Set<string>;
  selected: Record<string, boolean>;
  isLoading: boolean;
  isDeleting: boolean;
  showAll: boolean;
};

const trashSections: Array<{
  key: SectionKey;
  label: string;
  prefix: string;
  hint?: string;
}> = [
  {
    key: 'hero',
    label: 'Hero (Banner)',
    prefix: 'hero-folder',
    hint: 'Includes hero banners and any trends uploaded via storage.'
  },
  {
    key: 'products-main',
    label: 'Products (Main)',
    prefix: 'products/main'
  },
  {
    key: 'products-gallery',
    label: 'Products (Gallery)',
    prefix: 'products/gallery'
  },
  {
    key: 'special-products-main',
    label: 'Special Products (Main)',
    prefix: 'special-products/main'
  },
  {
    key: 'special-categories',
    label: 'Special Categories',
    prefix: 'special-categories',
    hint: 'Shows uploaded images used by special categories.'
  },
  {
    key: 'special-subcategories',
    label: 'Special Subcategories',
    prefix: 'special-subcategories',
    hint: 'Shows uploaded images used by special subcategories.'
  },
  {
    key: 'categories',
    label: 'Categories',
    prefix: 'categories'
  },
  {
    key: 'subcategories',
    label: 'Subcategories',
    prefix: 'subcategories'
  },
  {
    key: 'about-story',
    label: 'About Story',
    prefix: 'about-story'
  },
  {
    key: 'founders',
    label: 'Founders',
    prefix: 'about/founders'
  },
  {
    key: 'leadership',
    label: 'Leadership',
    prefix: 'about/leadership'
  },
  {
    key: 'trends',
    label: 'Trends (Folder)',
    prefix: 'trends',
    hint: 'If trends are still uploaded via storage, they may appear under Hero (Banner).'
  }
];

const emptyState: SectionState = {
  images: [],
  usedUrls: new Set<string>(),
  selected: {},
  isLoading: true,
  isDeleting: false,
  showAll: false
};

export default function AdminTrashPage() {
  const { toast } = useToast();
  const [activeKey, setActiveKey] = useState<SectionKey>('hero');
  const [binVersion, setBinVersion] = useState(0);
  const [sections, setSections] = useState<Record<SectionKey, SectionState>>(() => {
    const initial: Record<SectionKey, SectionState> = {} as Record<SectionKey, SectionState>;
    trashSections.forEach((section) => {
      initial[section.key] = { ...emptyState };
    });
    return initial;
  });

  const activeSection = trashSections.find((section) => section.key === activeKey) ?? trashSections[0];
  const sectionState = sections[activeKey];

  const change = (keys: SectionKey[], update: Partial<SectionState>) =>
    setSections((prev) => ({ ...prev, ...Object.fromEntries(keys.map((key) => [key, { ...prev[key], ...update }])) }));

  /** Fills these folders together. Nothing is shown as unused before every place that can use a picture has been read. */
  const loadFolders = async (folders: typeof trashSections, isGone = () => false) => {
    try {
      const lists = Object.fromEntries(folders.map(({ key, prefix }) => {
        const list = readApi(`/api/storage/images?prefix=${encodeURIComponent(prefix)}`);
        list.catch(() => {}); // Told below, where it is waited for.
        return [key, list];
      }));
      const usedUrls = await loadUsedPictures();
      await Promise.all(folders.map(async ({ key, prefix }) => {
        const images = await lists[key];
        if (!isGone()) change([key], { images, usedUrls, isLoading: false });
      }));
    } catch (error) {
      if (isGone()) return;
      change(folders.map(({ key }) => key), { isLoading: false });
      showError('Unable to load all images', error);
    }
  };

  useEffect(() => {
    let isGone = false;
    loadFolders(trashSections, () => isGone);
    return () => {
      isGone = true;
    };
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unusedImages = useMemo(
    () => sectionState.images.filter((img) => !sectionState.usedUrls.has(img.name)),
    [sectionState.images, sectionState.usedUrls]
  );

  const displayImages = useMemo(
    () => (sectionState.showAll ? sectionState.images : unusedImages),
    [sectionState.showAll, sectionState.images, unusedImages]
  );

  const allSelected =
    unusedImages.length > 0 && unusedImages.every((img) => sectionState.selected[img.name]);

  const toggleAll = () => {
    setSections((prev) => {
      const next = { ...prev };
      const selected: Record<string, boolean> = {};
      if (!allSelected) {
        unusedImages.forEach((img) => {
          selected[img.name] = true;
        });
      }
      next[activeKey] = { ...next[activeKey], selected };
      return next;
    });
  };

  const toggleOne = (name: string, checked: boolean) => {
    setSections((prev) => ({
      ...prev,
      [activeKey]: {
        ...prev[activeKey],
        selected: { ...prev[activeKey].selected, [name]: checked }
      }
    }));
  };

  const handleDelete = async () => {
    const paths = unusedImages.filter((img) => sectionState.selected[img.name]).map((img) => img.name);
    if (paths.length === 0) {
      toast({
        title: 'No selection',
        description: 'Select at least one image to delete.'
      });
      return;
    }

    setSections((prev) => ({
      ...prev,
      [activeKey]: { ...prev[activeKey], isDeleting: true }
    }));

    try {
      const failed = await moveImagesToBin(paths, (moved) =>
        setSections((prev) => ({
          ...prev,
          [activeKey]: {
            ...prev[activeKey],
            images: prev[activeKey].images.filter((img) => !moved.includes(img.name))
          }
        }))
      );
      setSections((prev) => ({
        ...prev,
        [activeKey]: { ...prev[activeKey], selected: {}, isDeleting: false }
      }));
      setBinVersion((version) => version + 1);
      toast({
        title: failed ? 'Some images were not moved' : 'Moved to recycle bin',
        description: failed
          ? `${failed} image(s) could not be moved. Please try again.`
          : 'You can restore them from the Recycle Bin below.',
        variant: failed ? 'destructive' : 'default'
      });
    } catch (error: any) {
      setSections((prev) => ({
        ...prev,
        [activeKey]: { ...prev[activeKey], isDeleting: false }
      }));
      toast({
        title: 'Delete failed',
        description: error?.message || 'Please try again.',
        variant: 'destructive'
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Storage Trash</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Review unused images per folder and move them to the recycle bin.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {trashSections.map((section) => {
          const state = sections[section.key];
          const unusedCount = state.images.filter((img) => !state.usedUrls.has(img.name)).length;
          return (
            <button
              key={section.key}
              aria-pressed={section.key === activeKey}
              onClick={() => setActiveKey(section.key)}
              className={cn(
                'rounded-lg border border-border bg-card p-4 text-left transition hover:border-foreground/30',
                activeKey === section.key && 'border-foreground/40 ring-1 ring-foreground/10'
              )}
            >
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-foreground">{section.label}</div>
                <span className="text-xs text-muted-foreground">Unused: {state.isLoading ? '…' : unusedCount}</span>
              </div>
              <div className="mt-2 text-xs text-muted-foreground">{section.prefix}</div>
              {section.hint ? (
                <div className="mt-2 text-xs text-muted-foreground">{section.hint}</div>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            {unusedImages.length} unused image{unusedImages.length === 1 ? '' : 's'} in{' '}
            <span className="text-foreground font-medium">{activeSection.label}</span>
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Showing {sectionState.showAll ? 'all images' : 'unused images only'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() =>
              setSections((prev) => ({
                ...prev,
                [activeKey]: { ...prev[activeKey], showAll: !prev[activeKey].showAll, selected: {} }
              }))
            }
          >
            {sectionState.showAll ? 'Show Unused Only' : 'Show All Images'}
          </Button>
          <ConfirmDialog
            title="Delete selected images?"
            description="The selected images move to the recycle bin. You can restore them later."
            confirmText="Delete"
            confirmVariant="destructive"
            onConfirm={handleDelete}
            disabled={sectionState.isDeleting || unusedImages.length === 0}
            trigger={
              <Button variant="destructive" disabled={sectionState.isDeleting || unusedImages.length === 0}>
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Selected
              </Button>
            }
          />
        </div>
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
              {sectionState.isLoading && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-sm text-muted-foreground">
                    Loading images...
                  </td>
                </tr>
              )}
              {!sectionState.isLoading && displayImages.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-sm text-muted-foreground">
                    No images found for this folder.
                  </td>
                </tr>
              )}
              {!sectionState.isLoading &&
                displayImages.map((img) => {
                  const isUsed = sectionState.usedUrls.has(img.name);
                  const checkboxDisabled = sectionState.showAll && isUsed;
                  return (
                    <tr key={img.name} className="border-b border-border hover:bg-muted/30 transition">
                      <td className="px-4 py-3">
                        <Checkbox
                          aria-label={`Select ${img.name}`}
                          checked={Boolean(sectionState.selected[img.name])}
                          onCheckedChange={(checked) => toggleOne(img.name, Boolean(checked))}
                          disabled={checkboxDisabled}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <img src={img.publicUrl} alt={img.name} loading="lazy" decoding="async" className="w-20 h-12 object-cover rounded-md border" />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{img.name}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <span>{img.createdAt ? new Date(img.createdAt).toLocaleString() : '-'}</span>
                          {sectionState.showAll && (
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium',
                                isUsed ? 'tone-success' : 'tone-warning'
                              )}
                            >
                              {isUsed ? 'Used' : 'Unused'}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      <DeletedProducts />

      <RecycleBin refreshKey={binVersion} onRestored={() => loadFolders([activeSection])} />
    </div>
  );
}
