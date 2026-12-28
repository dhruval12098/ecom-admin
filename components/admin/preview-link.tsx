'use client';

import { useState } from 'react';
import { Copy, ExternalLink, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { API_BASE_URL, apiFetch } from '@/lib/api-client';

const send = async (method: 'POST' | 'DELETE') => {
  const response = await apiFetch(`${API_BASE_URL}/api/preview-links`, {
    method, headers: { 'Content-Type': 'application/json' }, body: method === 'POST' ? '{}' : undefined
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.error || 'Please try again.');
  return result.data;
};

/** The owner makes a link that shows the closed shop in one browser. */
export function PreviewLink() {
  const { toast } = useToast();
  const [link, setLink] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setIsBusy(true);
    try {
      await work();
    } catch (error) {
      toast({ title: 'That did not work', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setIsBusy(false);
    }
  };
  const make = () => run(async () => {
    setLink((await send('POST')).link);
    toast({ title: 'Private link made' });
  });
  const closeAll = () => run(async () => {
    await send('DELETE');
    toast({ title: 'All private links are closed' });
  });
  const copy = () => run(async () => {
    await navigator.clipboard.writeText(link);
    toast({ title: 'Link copied' });
  });

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={make} disabled={isBusy}>
          <Link2 className="mr-2 h-4 w-4" />Make a private link
        </Button>
        <ConfirmDialog
          title="Close all private links?"
          description="Every browser that was opened with a private link sees the maintenance page again."
          confirmText="Yes, close them"
          confirmVariant="destructive"
          onConfirm={closeAll}
          trigger={<Button type="button" variant="ghost" disabled={isBusy}>Close all links</Button>}
        />
      </div>

      <Dialog open={link !== ''} onOpenChange={(isOpen) => !isOpen && setLink('')}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your private link</DialogTitle>
            <DialogDescription>
              It works once, in the first browser that opens it, within 1 hour. That browser then sees the shop for 7 days.
              For your phone, make a second link. Do not send it to anyone else.
            </DialogDescription>
          </DialogHeader>
          <Input aria-label="Private link" readOnly value={link} onFocus={(event) => event.target.select()} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={copy} disabled={isBusy}>
              <Copy className="mr-2 h-4 w-4" />Copy link
            </Button>
            <Button asChild>
              <a href={link} target="_blank" rel="noreferrer" onClick={() => setLink('')}>
                <ExternalLink className="mr-2 h-4 w-4" />Open the shop
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
