'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { showError } from '@/lib/show-error';
import { MOST_PICTURES, uploadPicture } from './product-data';
import { Panel } from './product-form';

const TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/avif';
const MOST_BYTES = 2 * 1024 * 1024;

type Props = { image: string; gallery: string[]; onImage: (url: string) => void; onGallery: (next: (old: string[]) => string[]) => void; onBusy: (isBusy: boolean) => void };

/** The main picture and up to six more. A chosen file is uploaded at once, and belongs to the product after saving. */
export function ProductPictures({ image, gallery, onImage, onGallery, onBusy }: Props) {
  const { toast } = useToast();
  const more = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'main' | 'gallery' | null>(null);

  const upload = async (kind: 'main' | 'gallery', files: File[]) => {
    const good = files.filter((file) => file.size <= MOST_BYTES);
    if (good.length < files.length) toast({ title: 'File too large', description: 'Please upload an image smaller than 2 MB.', variant: 'destructive' });
    if (!good.length) return;
    setBusy(kind);
    onBusy(true);
    try {
      for (const file of good) {
        const url = await uploadPicture(file, kind);
        if (kind === 'main') onImage(url);
        else onGallery((old) => [...old, url].slice(0, MOST_PICTURES));
      }
      toast({ title: 'Success', description: kind === 'main' ? 'Main image uploaded.' : 'Gallery image uploaded.' });
    } catch (problem) {
      showError(kind === 'main' ? 'Main image upload failed' : 'Gallery image upload failed', problem);
    } finally {
      setBusy(null);
      onBusy(false);
    }
  };

  const remove = (label: string, onClick: () => void) => (
    <Button type="button" variant="outline" size="icon" aria-label={label} title={label} onClick={onClick} className="absolute right-1.5 top-1.5 z-10 size-7 rounded-full bg-card"><X /></Button>
  );

  return (
    <Panel title="Pictures" hint="JPG, PNG or WebP, up to 2 MB each. A square picture on white looks best.">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="relative col-span-2 row-span-2 flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-dashed border-input bg-muted transition-colors hover:border-muted-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {image && <img src={image} alt="Main picture" className="size-full bg-white object-contain" />}
          {!image && busy !== 'main' && (
            <span className="flex flex-col items-center gap-2 text-center text-[13px] text-muted-foreground">
              <ImagePlus className="size-6" aria-hidden />
              <span><span className="font-medium text-foreground">Main picture</span><br />Click or drop a file here</span>
            </span>
          )}
          {busy === 'main' && <span className="absolute inset-0 flex items-center justify-center bg-card/70"><Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Uploading" /></span>}
          <input
            type="file" aria-label="Main image" accept={TYPES} disabled={busy !== null}
            onChange={(event) => { upload('main', [...(event.target.files || [])]); event.target.value = ''; }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
          {image && remove('Remove main image', () => onImage(''))}
        </div>
        {gallery.map((url, at) => (
          <div key={url} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Picture ${at + 2}`} loading="lazy" className="size-full object-contain" />
            {remove(`Remove picture ${at + 2}`, () => onGallery((old) => old.filter((other) => other !== url)))}
          </div>
        ))}
        {gallery.length < MOST_PICTURES && (
          <button
            type="button" disabled={busy !== null} onClick={() => more.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-input text-[13px] font-medium text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground"
          >
            {busy === 'gallery' ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Plus className="size-5" aria-hidden />}
            {busy === 'gallery' ? 'Uploading...' : 'Add Image'}
          </button>
        )}
        <input
          ref={more} type="file" aria-label="More images" accept={TYPES} multiple className="hidden"
          onChange={(event) => { upload('gallery', [...(event.target.files || [])].slice(0, MOST_PICTURES - gallery.length)); event.target.value = ''; }}
        />
      </div>
    </Panel>
  );
}
