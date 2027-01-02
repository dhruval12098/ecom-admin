'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

type Question = { title: string; text?: ReactNode; changes?: string[]; yes: string; isDanger?: boolean };
type Asked = Question & { answer: (isYes: boolean) => void };

let show: ((asked: Asked) => void) | undefined;

/** "Are you sure?" before something that customers notice. `if (!(await askFirst({ … }))) return;` */
export const askFirst = (question: Question) =>
  new Promise<boolean>((answer) => (show ? show({ ...question, answer }) : answer(window.confirm(question.title))));

/** The window of askFirst. It is on the page once, around all admin pages. */
export function AskFirst() {
  const [asked, setAsked] = useState<Asked>();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    show = (next) => {
      setAsked(next);
      setIsOpen(true);
    };
    return () => { show = undefined; };
  }, []);

  const close = (isYes: boolean) => {
    setIsOpen(false);
    asked?.answer(isYes);
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && close(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{asked?.title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              {asked?.text && <p>{asked.text}</p>}
              {asked?.changes && (
                <ul className="max-h-60 space-y-1 overflow-y-auto rounded-md border border-border bg-muted px-3 py-2.5 text-left text-foreground">
                  {asked.changes.map((change) => <li key={change}>{change}</li>)}
                </ul>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => close(true)} className={cn(asked?.isDanger && 'bg-destructive text-destructive-foreground hover:bg-destructive/90')}>{asked?.yes}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
