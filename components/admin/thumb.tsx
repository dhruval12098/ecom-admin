'use client';

import { useState } from 'react';
import { ImageOff } from 'lucide-react';

/** A small picture in a list, or a quiet sign that there is none or that the file is gone. */
export function Thumb({ src }: { src?: string | null }) {
  const [broken, setBroken] = useState<string>();
  if (!src || src === broken) {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground" title={src ? 'The picture file is gone' : 'No picture'}>
        <ImageOff className="size-4" aria-hidden />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(src)} className="size-10 shrink-0 rounded-md border border-border bg-white object-contain" />
  );
}
