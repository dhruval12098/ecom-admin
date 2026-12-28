'use client';

import { Pager } from '@/components/admin/pager';
import { StockDialog } from '@/components/admin/stock-dialog';
import { TableState } from '@/components/admin/table-state';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useApi } from '@/lib/use-api';
import { Button } from '@/components/ui/button';
import { AlertCircle, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Suspense } from 'react';
import Loading from './loading';
import Link from 'next/link';



export default function InventoryPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 35;
  const [level, setLevel] = useState('any');
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [viewMode, setViewMode] = useState<'overview' | 'reserved' | 'notifications'>('overview');

  const LOW_STOCK_DEFAULT = 10;

  const { data: stock, error, isLoading, reload } = useApi<any[]>('/api/products/stock');

  const inventory = useMemo(() => (stock || []).map((p) => {
        const variants = Array.isArray(p.variants) ? p.variants : [];
        const hasVariants = variants.length > 0;
        const baseStock = Number(p.stock_quantity || 0);
        const basePrice = Number(p.price || 0);
        const totalVariantStock = variants.reduce((sum: number, v: any) => {
          const qty = Number(v.stock_quantity ?? v.stockQuantity ?? 0);
          return sum + (Number.isFinite(qty) ? qty : 0);
        }, 0);
        const totalVariantValue = variants.reduce((sum: number, v: any) => {
          const qty = Number(v.stock_quantity ?? v.stockQuantity ?? 0);
          const price = Number(v.price ?? v.variant_price ?? 0);
          const safeQty = Number.isFinite(qty) ? qty : 0;
          const safePrice = Number.isFinite(price) ? price : 0;
          return sum + safeQty * safePrice;
        }, 0);
        const totalStock = hasVariants ? totalVariantStock : baseStock;
        const totalValue = hasVariants ? totalVariantValue : baseStock * basePrice;
        const minLevel = Number(p.low_stock_level ?? LOW_STOCK_DEFAULT);
        const status =
          totalStock === 0 ? 'Out of Stock' : totalStock < minLevel ? 'Low Stock' : 'Normal';

        return {
          id: p.id,
          product: p.name || p.title || `Product ${p.id}`,
          price: basePrice,
          stock: totalStock,
          totalValue,
          reserved: Number(p.reserved || 0),
          minLevel,
          status,
          variants
        };
  }), [stock]);

  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) reload(); }, 15000);
    return () => clearInterval(timer);
  }, [reload]);

  const notifications = useMemo(() => {
    const items = inventory
      .filter((i) => i.status !== 'Normal')
      .map((i) => ({
        id: i.id,
        type: i.status === 'Out of Stock' ? 'out_of_stock' : 'low_stock',
        product: i.product,
        message:
          i.status === 'Out of Stock'
            ? 'Item is out of stock'
            : `Low stock alert: Only ${i.stock} units remaining`,
        time: 'Just now',
        read: false,
      }));
    return items;
  }, [inventory]);

  const filteredInventory = inventory.filter((item) =>
    (level === 'any' || item.status === level) && String(item.product || '').toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    setPage(1);
    // Another search starts with nothing ticked, so a hidden product is never changed by accident.
    setChosen(new Set());
  }, [search, level, inventory.length, viewMode]);

  const totalItems = filteredInventory.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pagedInventory = filteredInventory.slice(startIndex, startIndex + pageSize);
  const isPageChosen = pagedInventory.length > 0 && pagedInventory.every(({ id }) => chosen.has(id));
  const tick = (ids: number[], on: boolean) => {
    const next = new Set(chosen);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    setChosen(next);
  };

  return (
    <Suspense fallback={<Loading />}>
        <div className="space-y-6 text-[13px]">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Inventory</h1>
            <p className="text-muted-foreground text-sm mt-1">Manage stock levels and inventory</p>
          </div>

          {/* View Mode Tabs */}
          <div className="flex gap-2 border-b border-border">
            <button
              aria-pressed={viewMode === 'overview'}
              onClick={() => setViewMode('overview')}
              className={`px-4 py-2 font-medium text-sm border-b-2 transition ${
                viewMode === 'overview'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              Overview
            </button>
            <button
              aria-pressed={viewMode === 'reserved'}
              onClick={() => setViewMode('reserved')}
              className={`px-4 py-2 font-medium text-sm border-b-2 transition ${
                viewMode === 'reserved'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              Reserved Stock
            </button>
            <button
              aria-pressed={viewMode === 'notifications'}
              onClick={() => setViewMode('notifications')}
              className={`px-4 py-2 font-medium text-sm border-b-2 transition ${
                viewMode === 'notifications'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              Notifications
            </button>
          </div>

          {/* Low Stock Alert */}
          {inventory.some((i) => i.status === 'Low Stock') && <div className="tone-warning border rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-semibold text-foreground">Low Stock Alert</p>
              <p className="text-sm text-foreground">
                {inventory.filter((i) => i.status === 'Low Stock').length} items are running low on stock. Please reorder soon.
              </p>
            </div>
          </div>}

          {/* Search */}
          <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-60 flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-md bg-card border border-border focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring"
            />
          </div>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger aria-label="Stock level" className="w-40 border-border bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any stock</SelectItem>
              <SelectItem value="Normal">Normal</SelectItem>
              <SelectItem value="Low Stock">Low stock</SelectItem>
              <SelectItem value="Out of Stock">Out of stock</SelectItem>
            </SelectContent>
          </Select>
          </div>

          {/* Overview View */}
          {viewMode === 'overview' && (
            <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
              {chosen.size > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-b border-border bg-secondary px-4 py-2 text-sm" role="region" aria-label="Chosen products">
                  <span className="mr-2 font-medium">{chosen.size} selected</span>
                  <StockDialog ids={[...chosen]} onDone={() => { setChosen(new Set()); reload(); }} />
                  {isPageChosen && chosen.size < filteredInventory.length && (
                    <Button size="sm" variant="ghost" onClick={() => tick(filteredInventory.map(({ id }) => id), true)}>Select all {filteredInventory.length}</Button>
                  )}
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setChosen(new Set())}>Cancel</Button>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="w-10 px-4 py-2 text-left">
                        <Checkbox aria-label="Select this page" checked={isPageChosen} disabled={!pagedInventory.length} onCheckedChange={(on) => tick(pagedInventory.map(({ id }) => id), on === true)} />
                      </th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Product</th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Current Stock</th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Min Level</th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Status</th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Inventory Value</th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <TableState columns={7} isLoading={isLoading} error={error} isEmpty={pagedInventory.length === 0} empty="No products found." onRetry={reload} />
                    {pagedInventory.map((item) => (
                      <tr key={item.id} className="border-b border-border hover:bg-muted/30 transition">
                        <td className="px-4 py-2">
                          <Checkbox aria-label={`Select ${item.product}`} checked={chosen.has(item.id)} onCheckedChange={(on) => tick([item.id], on === true)} />
                        </td>
                        <td className="px-4 py-2 text-[13px] font-medium text-foreground">
                          <div>{item.product}</div>
                          {item.variants && item.variants.length > 0 && (
                            <div className="text-xs text-muted-foreground mt-1">
                              Variants: {item.variants.map((v: any) => `${v.name} (${v.stock_quantity || 0})`).join(', ')}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2 text-[13px] font-semibold text-foreground">{item.stock} units</td>
                        <td className="px-4 py-2 text-[13px] text-muted-foreground">{item.minLevel} units</td>
                        <td className="px-4 py-2 text-[13px]">
                          <Badge
                            className={
                              item.status === 'Normal'
                                ? 'tone-success'
                                : item.status === 'Low Stock'
                                  ? 'tone-warning'
                                  : 'tone-danger'
                            }
                          >
                            {item.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-2 text-[13px] font-semibold text-foreground">
                          € {Math.round(item.totalValue ?? item.price * item.stock)}
                        </td>
                        <td className="px-4 py-2 text-[13px]">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/admin/inventory/${item.id}`}
                              className="inline-flex items-center rounded-md border border-border px-3 py-1 text-xs font-medium text-foreground hover:bg-muted"
                            >
                              View
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Reserved Stock View */}
          {viewMode === 'reserved' && (
            <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Product</th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Total Stock</th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Reserved</th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Available</th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Reserve %</th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold text-foreground">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <TableState columns={6} isLoading={isLoading} error={error} isEmpty={pagedInventory.length === 0} empty="No products found." onRetry={reload} />
                    {pagedInventory.map((item) => {
                      const reservePercent = item.reserved > 0 ? Math.round((item.reserved / (item.stock + item.reserved)) * 100) : 0;
                      return (
                        <tr key={item.id} className="border-b border-border hover:bg-muted/30 transition">
                          <td className="px-4 py-2 text-[13px] font-medium text-foreground">{item.product}</td>
                          <td className="px-4 py-2 text-[13px] font-semibold text-foreground">{item.stock + item.reserved} units</td>
                          <td className="px-4 py-2 text-[13px] text-foreground font-semibold">{item.reserved} units</td>
                          <td className="px-4 py-2 text-[13px] text-primary font-semibold">{item.stock} units</td>
                          <td className="px-4 py-2 text-[13px] font-medium text-foreground">{reservePercent}%</td>
                          <td className="px-4 py-2 text-[13px]">
                            <Button variant="outline" size="sm" asChild><Link href="/admin/orders">Orders</Link></Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Notifications View */}
          {viewMode === 'notifications' && (
            <div className="space-y-2">
              {notifications.map((notif) => (
                <div key={notif.id} className={`p-4 rounded-lg border ${notif.read ? 'bg-background border-border' : 'bg-primary/5 border-primary/20'}`}>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className={`font-medium ${notif.read ? 'text-foreground' : 'text-primary font-semibold'}`}>
                        {notif.product}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">{notif.message}</p>
                    </div>
                    <div className="text-xs text-muted-foreground whitespace-nowrap ml-4">{notif.time}</div>
                  </div>
                </div>
              ))}
              {!isLoading && notifications.length === 0 && (
                <div className="text-sm text-muted-foreground">No notifications.</div>
              )}
            </div>
          )}

          {viewMode !== 'notifications' && <div className="rounded-lg border border-border bg-card"><Pager page={safePage} pageSize={pageSize} total={totalItems} onPage={setPage} /></div>}
        </div>
      </Suspense>
  );
}
