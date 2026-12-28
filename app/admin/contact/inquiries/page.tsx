'use client';

import { Skeleton } from '@/components/admin/table-state';
import { useApi } from '@/lib/use-api';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import {

  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';


type Inquiry = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
  created_at: string;
};

export default function InquiriesPage() {
  const { data: messages = [], error, isLoading } = useApi<Inquiry[]>('/api/contact/messages?limit=50');

  return (
    <>
      <Button variant="outline" size="sm" asChild className="mb-3 gap-2">
        <Link href="/admin/content?tab=contact">
          <ArrowLeft className="h-4 w-4" />
          Back to Contact
        </Link>
      </Button>

      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Inquiries</h1>
        <p className="text-muted-foreground">All Contact form submissions.</p>
      </div>

      <Card className="p-6 mt-6">
        {isLoading ? (
          <div className="space-y-3">{[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-5" />)}</div>
        ) : (
          <div>
            {error && <p role="alert" className="text-sm text-destructive">This could not be loaded: {error}</p>}
            {!error && messages.length === 0 && (
              <div className="text-muted-foreground">No inquiries yet.</div>
            )}
            {messages.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Message</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {messages.map((msg) => (
                    <TableRow key={msg.id}>
                      <TableCell>{new Date(msg.created_at).toLocaleString()}</TableCell>
                      <TableCell>{msg.name}</TableCell>
                      <TableCell>{msg.email}</TableCell>
                      <TableCell>{msg.phone || '-'}</TableCell>
                      <TableCell>{msg.subject}</TableCell>
                      <TableCell className="whitespace-normal">{msg.message}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        )}
      </Card>
    </>
  );
}
