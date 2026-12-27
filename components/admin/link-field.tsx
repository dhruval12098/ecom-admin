'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { LinkWizard } from './link-wizard';

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (link: string) => void;
  wizardTitle: string;
}

/** A link that is typed, or made by choosing a product. */
export function LinkField({ id, label, value, onChange, wizardTitle }: Props) {
  const [isChosen, setIsChosen] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label htmlFor={`${id}-selector`}>Use Category Selector</Label>
        <Switch
          id={`${id}-selector`}
          checked={isChosen}
          onCheckedChange={setIsChosen}
        />
      </div>
      <div>
        <Label htmlFor={id}>{label}</Label>
        <Input id={id} type="url" value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://example.com/collection" readOnly={isChosen} />
        <p className="text-xs text-muted-foreground mt-1">
          {isChosen ? 'Choose below to change this link.' : 'This link will open when the picture is clicked on the homepage.'}
        </p>
      </div>
      {isChosen && (
        <Button type="button" variant="outline" onClick={() => setIsOpen(true)}>
          Select Category / Product / Variant
        </Button>
      )}
      <LinkWizard open={isOpen} onOpenChange={setIsOpen} title={wizardTitle} onApply={onChange} />
    </div>
  );
}
