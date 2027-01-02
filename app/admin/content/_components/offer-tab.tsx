'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { readApi } from '@/lib/api-client';
import { showError } from '@/lib/show-error';

const EMPTY = { message: '', linkText: '', linkUrl: '', isActive: true, speed: '20' };

export function OfferTab() {
  const [offer, setOffer] = useState(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const change = (changes: Partial<typeof EMPTY>) => setOffer((shown) => ({ ...shown, ...changes }));

  useEffect(() => {
    readApi('/api/announcement-bar')
      .then((saved) => {
        if (!saved) return;
        setOffer({
          message: saved.message || '', linkText: saved.link_text || '', linkUrl: saved.link_url || '',
          isActive: saved.is_active !== false, speed: String(saved.speed || 20)
        });
      })
      .catch((error) => showError('Failed to load offer bar', error))
      .finally(() => setIsLoading(false));
  }, []);

  const save = async () => {
    if (!offer.message.trim()) {
      showError('Something is missing', 'Fill in the message.');
      return;
    }
    setIsSaving(true);
    try {
      await readApi('/api/announcement-bar', 'PUT', {
        message: offer.message, linkText: offer.linkText || null, linkUrl: offer.linkUrl || null,
        isActive: offer.isActive, speed: Number(offer.speed) || 20
      });
      toast({ title: 'Saved', description: 'Offer bar updated successfully.' });
    } catch (error) {
      showError('Failed to save offer bar', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Offer Bar</h2>
      <Card className="p-5 space-y-4">
        {isLoading ? (
          <div className="text-muted-foreground">Loading offer bar...</div>
        ) : (
          <>
            <div>
              <Label htmlFor="message">Message *</Label>
              <Textarea id="message" rows={3} value={offer.message} onChange={(e) => change({ message: e.target.value })} placeholder="e.g. Free shipping over EUR 69 | Fresh products every weekend" aria-describedby="message-help" />
              <p id="message-help" className="mt-1 text-xs text-muted-foreground">Put a | between messages. They are shown one after another in the same place.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="link-text">Link Text</Label>
                <Input id="link-text" value={offer.linkText} onChange={(e) => change({ linkText: e.target.value })} placeholder="e.g. Shop now" />
              </div>
              <div>
                <Label htmlFor="link-url">Link URL</Label>
                <Input id="link-url" value={offer.linkUrl} onChange={(e) => change({ linkUrl: e.target.value })} placeholder="https://example.com/collection" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <Label htmlFor="round-seconds">Seconds for one round of all messages</Label>
                <Input id="round-seconds" type="number" min={6} value={offer.speed} onChange={(e) => change({ speed: e.target.value })} />
              </div>
              <div className="flex items-center gap-3">
                <input id="offerActive" type="checkbox" checked={offer.isActive} onChange={(e) => change({ isActive: e.target.checked })} className="h-4 w-4" />
                <Label htmlFor="offerActive">Show offer bar</Label>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={save} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save Offer'}</Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
