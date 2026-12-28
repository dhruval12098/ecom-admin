'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Skeleton } from '@/components/admin/table-state';
import { Button } from '@/components/ui/button';
import { loadProduct } from '../../_components/product-data';
import { ProductForm } from '../../_components/product-form';

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<Awaited<ReturnType<typeof loadProduct>>>();
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    loadProduct(id).then(setProduct, (problem) => setError(problem.message));
  }, [id]);
  useEffect(load, [load]);

  if (product) return <ProductForm start={product.form} known={product.saved} />;
  if (error) {
    return (
      <div role="alert" className="space-y-3 text-sm">
        <h1 className="text-lg font-semibold">This product could not be opened</h1>
        <p className="text-muted-foreground">{error}</p>
        <div className="flex gap-2">
          <Button onClick={load}>Try again</Button>
          <Button variant="outline" asChild><Link href="/admin/products">Back to products</Link></Button>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-6xl space-y-5" aria-busy="true">
      <h1 className="sr-only">Edit product</h1>
      <Skeleton className="h-9 w-72" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5"><Skeleton className="h-72" /><Skeleton className="h-80" /></div>
        <div className="space-y-5"><Skeleton className="h-32" /><Skeleton className="h-52" /></div>
      </div>
    </div>
  );
}
