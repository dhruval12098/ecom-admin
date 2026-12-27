import { toast } from '@/hooks/use-toast';

/** Tells the admin that something failed, and why. Every failed action or load ends here instead of staying silent. */
export const showError = (title: string, error?: unknown) => {
  const reason = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  toast({
    title,
    description: !reason || reason === 'Failed to fetch' ? 'The server could not be reached. Please try again.' : reason,
    variant: 'destructive'
  });
};
