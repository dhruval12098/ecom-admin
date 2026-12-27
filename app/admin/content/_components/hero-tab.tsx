'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Save, X } from 'lucide-react';
import { LinkField } from '@/components/admin/link-field';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { readApi } from '@/lib/api-client';
import { showError } from '@/lib/show-error';
import { PictureField } from './picture-field';
import { PictureRow } from './picture-row';

interface Slide {
  id: number;
  title: string | null;
  subtitle: string | null;
  image_url: string;
  mobile_image_url: string | null;
}

const EMPTY = { imageUrl: '', mobileImageUrl: '', buttonLink: '' };

export function HeroTab() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [isAdding, setIsAdding] = useState(false);

  const load = useCallback(() => readApi('/api/hero-slides').then(setSlides, (error) => showError('Could not load the banners', error)), []);
  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (id: number) => {
    try {
      await readApi(`/api/hero-slides/${id}`, 'DELETE');
      setSlides((shown) => shown.filter((slide) => slide.id !== id));
      toast({ title: 'Success', description: 'Banner deleted successfully.' });
    } catch (error) {
      showError('Failed to delete banner', error);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h2 className="text-xl font-semibold">Hero Slider Banners</h2>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/admin/content/hero-trash">Trash</Link>
          </Button>
          <Button onClick={() => setIsAdding(true)} disabled={isAdding}>
            <Plus className="w-4 h-4" />
            Add Banner
          </Button>
        </div>
      </div>
      <div className="grid gap-4">
        {isAdding && (
          <NewBanner
            onClose={() => setIsAdding(false)}
            onSaved={() => {
              setIsAdding(false);
              void load();
            }}
          />
        )}
        {slides.map((slide) => (
          <PictureRow
            key={slide.id}
            picture={slide.mobile_image_url || slide.image_url}
            title={slide.title || 'Hero Banner'}
            editHref={`/admin/content/hero/${slide.id}`}
            question="Are you sure?"
            warning="This cannot be undone. The banner disappears from the shop."
            onDelete={() => remove(slide.id)}
          >
            <p className="text-sm text-muted-foreground">{slide.subtitle || 'Ecommerce Banner'}</p>
            <p className="text-xs text-muted-foreground mt-2">Autoplay: 2 seconds</p>
          </PictureRow>
        ))}
      </div>
    </div>
  );
}

function NewBanner({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [banner, setBanner] = useState(EMPTY);
  const [isBusy, setIsBusy] = useState(false);
  const change = (changes: Partial<typeof EMPTY>) => setBanner((shown) => ({ ...shown, ...changes }));

  const save = async () => {
    setIsBusy(true);
    try {
      await readApi('/api/hero-slides', 'POST', { imageUrl: banner.imageUrl, mobileImageUrl: banner.mobileImageUrl || null, buttonLink: banner.buttonLink || null });
      toast({ title: 'Success', description: 'Banner added successfully.' });
      onSaved();
    } catch (error) {
      showError('Failed to add banner', error);
      setIsBusy(false);
    }
  };

  return (
    <Card className="p-4 sm:p-6 border-2 border-primary/20 bg-primary/5">
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-semibold text-foreground">Add New Banner</h3>
          <Button variant="outline" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
            Cancel
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <PictureField id="desktop-image" label="Desktop Image *" folder="hero-folder" value={banner.imageUrl} onChange={(imageUrl) => change({ imageUrl })} onBusy={setIsBusy} />
          <PictureField id="mobile-image-optional" label="Mobile Image (optional)" folder="hero-folder" value={banner.mobileImageUrl} onChange={(mobileImageUrl) => change({ mobileImageUrl })} onBusy={setIsBusy} />
        </div>
        <LinkField id="banner-link" label="Banner Link" value={banner.buttonLink} onChange={(buttonLink) => change({ buttonLink })} wizardTitle="Select Link Target for Banner" />
        <Button onClick={save} disabled={isBusy || !banner.imageUrl}>
          <Save className="w-4 h-4" />
          Save Banner
        </Button>
      </div>
    </Card>
  );
}
