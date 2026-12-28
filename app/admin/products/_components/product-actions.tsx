import Link from 'next/link';
import { EyeOff, Globe, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

type Props = { id: number; name: string; isPublished: boolean; isBusy: boolean; onDelete: () => void; onPublish: (publish: boolean) => void };

const LOOK = 'size-8 text-muted-foreground hover:text-foreground';

/** Edit, delete, and the menu with publishing. */
export function ProductActions({ id, name, isPublished, isBusy, onDelete, onPublish }: Props) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      <Button asChild variant="ghost" size="icon" className={LOOK}>
        <Link href={`/admin/products/edit/${id}`} aria-label="Edit" title="Edit"><Pencil /></Link>
      </Button>
      <ConfirmDialog
        title={`Delete ${name}?`}
        description="It leaves the shop. You can put it back, with its sizes and pictures, from the Recycle Bin."
        confirmText="Delete"
        confirmVariant="destructive"
        onConfirm={onDelete}
        disabled={isBusy}
        trigger={
          <Button variant="ghost" size="icon" aria-label="Delete" title="Delete" disabled={isBusy} className="size-8 text-muted-foreground hover:text-destructive"><Trash2 /></Button>
        }
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`More for ${name}`} disabled={isBusy} className={LOOK}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onSelect={() => onPublish(!isPublished)}>
            {isPublished ? <><EyeOff /> Move to draft</> : <><Globe /> Publish</>}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
