'use client';

import { Skeleton } from '@/components/admin/table-state';
import { useApi } from '@/lib/use-api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileText, Edit } from 'lucide-react';
import Link from 'next/link';


type DocPage = {
  id: number;
  slug: string;
  title: string;
  content: string;
  updated_at: string;
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return 'Not updated';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not updated';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export default function DocsAdminPage() {
  const { data: docs = [], error, isLoading } = useApi<DocPage[]>('/api/docs');

  return (
    <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Docs</h1>
          <p className="text-muted-foreground mt-1">
            Manage Terms, Privacy Policy, and Returns content.
          </p>
        </div>

        {isLoading && <div className="grid grid-cols-1 md:grid-cols-3 gap-4">{[1, 2, 3].map((n) => <Skeleton key={n} className="h-36" />)}</div>}
        {error && <p role="alert" className="text-sm text-destructive">This could not be loaded: {error}</p>}

        {!isLoading && !error && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {docs.map((doc) => (
              <Card key={doc.slug} className="p-5 border border-border rounded-lg shadow-sm bg-card">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-md bg-secondary flex items-center justify-center text-muted-foreground">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base font-semibold text-foreground">{doc.title}</h3>
                    <p className="text-muted-foreground text-sm mt-1">
                      Last updated: {formatDate(doc.updated_at)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">/{doc.slug}</p>
                  </div>
                </div>
                <div className="mt-4">
                  <Button asChild variant="outline" size="sm" className="gap-2">
                    <Link href={`/admin/docs/${doc.slug}`}>
                      <Edit className="w-4 h-4" />
                      Edit
                    </Link>
                  </Button>
                </div>
              </Card>
            ))}

            {!docs.length && (
              <Card className="p-6 border border-dashed text-center text-muted-foreground">
                No docs found. Please confirm the seed rows exist in `docs_pages`.
              </Card>
            )}
          </div>
        )}
      </div>
  );
}
