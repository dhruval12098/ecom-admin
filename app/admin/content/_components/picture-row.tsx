import Link from 'next/link';
import { Edit, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface Props {
  picture: string;
  title: string;
  editHref: string;
  question: string;
  warning: string;
  onDelete: () => void;
  children: ReactNode;
}

/** One saved banner or trend, with its edit and delete buttons. */
export function PictureRow({ picture, title, editHref, question, warning, onDelete, children }: Props) {
  return (
    <Card className="p-4">
      <div className="flex flex-wrap gap-4">
        <img src={picture || '/placeholder.svg'} alt="" className="w-32 h-24 rounded-lg object-cover" />
        <div className="flex-1 min-w-40">
          <h3 className="font-semibold text-foreground">{title}</h3>
          {children}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link aria-label="Edit" href={editHref}>
              <Edit className="w-4 h-4" />
            </Link>
          </Button>
          <ConfirmDialog
            title={question}
            description={warning}
            confirmText="Delete"
            confirmVariant="destructive"
            onConfirm={onDelete}
            trigger={
              <Button aria-label="Delete" variant="outline" size="sm" className="text-destructive hover:text-destructive">
                <Trash2 className="w-4 h-4" />
              </Button>
            }
          />
        </div>
      </div>
    </Card>
  );
}
