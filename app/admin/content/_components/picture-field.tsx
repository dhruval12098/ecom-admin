'use client';

import { type ChangeEvent, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { showError } from '@/lib/show-error';
import { uploadPicture } from '@/lib/upload-picture';

interface Props {
  id: string;
  label: string;
  folder: string;
  value: string;
  onChange: (url: string) => void;
  onBusy: (isBusy: boolean) => void;
}

export function PictureField({ id, label, folder, value, onChange, onBusy }: Props) {
  const [isBusy, setIsBusy] = useState(false);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const field = event.currentTarget;
    const file = field.files?.[0];
    if (!file) return;
    const change = (busy: boolean) => {
      setIsBusy(busy);
      onBusy(busy);
    };
    change(true);
    try {
      onChange(await uploadPicture(file, folder));
      toast({ title: 'Picture uploaded', description: 'Save to use it.' });
    } catch (error) {
      field.value = '';
      showError('The picture was not uploaded', error);
    } finally {
      change(false);
    }
  };

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="file" onChange={upload} accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="mt-1" disabled={isBusy} />
      {value && <img src={value} alt="Preview" className="mt-4 w-full max-w-md h-48 rounded-lg object-cover border" />}
    </div>
  );
}
