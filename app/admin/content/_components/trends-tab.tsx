'use client';

import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { LinkField } from '@/components/admin/link-field';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { readApi } from '@/lib/api-client';
import { showError } from '@/lib/show-error';
import { PictureField } from './picture-field';
import { PictureRow } from './picture-row';

interface Trend {
  id: number;
  title: string;
  description: string;
  image_url: string;
}

const EMPTY = { title: '', description: '', imageUrl: '', linkUrl: '' };

export function TrendsTab() {
  const [trends, setTrends] = useState<Trend[] | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    readApi('/api/trends').then(setTrends, (error) => {
      setTrends([]);
      showError('Failed to load trends', error);
    });
  }, []);

  const remove = async (id: number) => {
    try {
      await readApi(`/api/trends/${id}`, 'DELETE');
      setTrends((shown) => (shown ?? []).filter((trend) => trend.id !== id));
      toast({ title: 'Success', description: 'Trend deleted successfully.' });
    } catch (error) {
      showError('Failed to delete trend', error);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">Current Trends</h2>
        <Button onClick={() => setIsAdding(true)} disabled={isAdding}>
          <Plus className="w-4 h-4" />
          Add Trend
        </Button>
      </div>
      {isAdding && (
        <NewTrend
          position={trends?.length ?? 0}
          onClose={() => setIsAdding(false)}
          onSaved={(trend) => {
            setIsAdding(false);
            setTrends((shown) => [...(shown ?? []), trend]);
          }}
        />
      )}
      <div className="grid gap-4">
        {trends === null && <div className="text-muted-foreground">Loading trends...</div>}
        {trends?.map((trend) => (
          <PictureRow
            key={trend.id}
            picture={trend.image_url}
            title={trend.title || 'Untitled'}
            editHref={`/admin/content/trends/${trend.id}`}
            question="Delete this trend?"
            warning="This cannot be undone."
            onDelete={() => remove(trend.id)}
          >
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{trend.description || 'No description'}</p>
          </PictureRow>
        ))}
      </div>
    </div>
  );
}

function NewTrend({ position, onClose, onSaved }: { position: number; onClose: () => void; onSaved: (trend: Trend) => void }) {
  const [trend, setTrend] = useState(EMPTY);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const change = (changes: Partial<typeof EMPTY>) => setTrend((shown) => ({ ...shown, ...changes }));

  const save = async () => {
    if (!trend.title.trim() || !trend.description.trim() || !trend.imageUrl) {
      showError('Something is missing', 'Fill in the title and description, and choose a picture.');
      return;
    }
    setIsSaving(true);
    try {
      const saved = await readApi('/api/trends', 'POST', { ...trend, linkUrl: trend.linkUrl || null, sortOrder: position });
      toast({ title: 'Success', description: 'Trend added successfully.' });
      onSaved(saved);
    } catch (error) {
      showError('Failed to add trend', error);
      setIsSaving(false);
    }
  };

  return (
    <Card className="p-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input id="title" value={trend.title} onChange={(e) => change({ title: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" rows={3} value={trend.description} onChange={(e) => change({ description: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <PictureField id="image" label="Image" folder="trends" value={trend.imageUrl} onChange={(imageUrl) => change({ imageUrl })} onBusy={setIsUploading} />
        </div>
        <div className="md:col-span-2">
          <LinkField id="link" label="Link" value={trend.linkUrl} onChange={(linkUrl) => change({ linkUrl })} wizardTitle="Select Link Target for Trend" />
        </div>
        <div className="md:col-span-2 flex gap-2">
          <Button onClick={save} disabled={isSaving || isUploading}>{isSaving ? 'Saving...' : 'Save Trend'}</Button>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Card>
  );
}
