'use client';

import { orderDetails, receiptHtml } from '@/lib/print-receipt';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Check, Download, RotateCcw, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useEffect, useState } from 'react';
import { showThenRefresh } from '@/lib/use-api';
import { formatCurrency } from '@/lib/currency';
import { vatLines } from '@/lib/vat';
import { askFirst } from '@/components/ui/ask-first';
import { useParams } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

export default function OrderDetailsPage() {
  const params = useParams();
  const orderId = String(params?.orderId || '');
  const orderStatuses = ['Pending', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];
  const [order, setOrder] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentStatus, setCurrentStatus] = useState('Pending');
  const [pendingStatus, setPendingStatus] = useState('Pending');
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const printDeliveryAddress = () => {
    if (!order) return;
    const payment = splitPaymentMethod(
      order.payments?.[0]?.method || order.payment_method || order.paymentMethod,
      order.payments?.[0]?.payment_brand,
      order.payments?.[0]?.payment_method_type
    );
    const win = window.open('', 'printWindow', 'width=800,height=600');
    if (!win) {
      toast({ title: 'Receipt not opened', description: 'Allow pop-ups for this site and try again.', variant: 'destructive' });
      return;
    }
    win.document.write(receiptHtml(order, {
      status: normalizeStatus(order.status || ''),
      paymentLine: payment.detail !== '-' ? `${payment.gateway} • ${payment.detail}` : payment.gateway
    }));
    win.document.close();
  };
  const [isDownloadingInvoice, setIsDownloadingInvoice] = useState(false);
  const [isSyncingPayment, setIsSyncingPayment] = useState(false);
  const [isRefunding, setIsRefunding] = useState(false);
  const isOwner = useIsOwner();
  const [isMarkingCodPaid, setIsMarkingCodPaid] = useState(false);
  const [downloadSeconds, setDownloadSeconds] = useState(0);
  const { toast } = useToast();
  const statusTone: Record<string, string> = {
    Pending: 'tone-warning',
    Confirmed: 'tone-info',
    Preparing: 'tone-progress',
    'Out for Delivery': 'tone-progress',
    Delivered: 'tone-success',
    Cancelled: 'tone-danger',
  };

  const normalizeStatus = (status: string) => {
    if (!status) return 'Pending';
    const cleaned = status.replace(/_/g, ' ').trim();
    return cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const statusKey = (value: string) =>
    String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');

  const statusIndex = (value: string) => {
    const key = statusKey(value);
    return orderStatuses.findIndex((s) => statusKey(s) === key);
  };

  const canonicalStatus = (value: string) => {
    const key = statusKey(value);
    const match = orderStatuses.find((s) => statusKey(s) === key);
    return match || normalizeStatus(value);
  };

  const splitPaymentMethod = (raw: string | null | undefined, brand?: string | null, methodType?: string | null) => {
    if (brand) return { gateway: 'Worldline', detail: String(brand).toUpperCase() };
    if (methodType) return { gateway: 'Worldline', detail: String(methodType).toUpperCase() };
    if (!raw) return { gateway: 'Worldline', detail: '-' };
    const value = String(raw).trim().toUpperCase();
    if (value.startsWith('WORLDLINE_')) {
      return { gateway: 'Worldline', detail: value.replace('WORLDLINE_', '') };
    }
    if (value === 'WORLDLINE') return { gateway: 'Worldline', detail: '-' };
    return { gateway: value, detail: '-' };
  };

  const isCodPaymentMethod = (raw: string | null | undefined) => {
    const value = String(raw || '').trim().toLowerCase();
    return value === 'cod' || value.includes('cash') || value.includes('cash on delivery');
  };

  const fetchOrder = async () => {
    try {
      setIsLoading(true);
      setError(null);
      if (!orderId) return;
      let before: string | null = null;
      await showThenRefresh<{ status?: string }>(`/api/orders/${orderId}`, (data) => {
        setOrder(data);
        const status = canonicalStatus(data.status || 'Pending');
        setCurrentStatus(status);
        // A status that was chosen while the fresh answer was on its way stays chosen.
        const shown = before;
        setPendingStatus((chosen) => (shown === null || chosen === shown ? status : chosen));
        before = status;
        setIsLoading(false);
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to load order');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  const handleSyncPayment = async () => {
    if (!orderId) return;
    try {
      setIsSyncingPayment(true);
      const response = await apiFetch(`${API_BASE_URL}/api/worldline/checkout-status?orderId=${encodeURIComponent(orderId)}`);
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error);
      await fetchOrder();
    } catch (error) {
      showError('Payment status not updated', error);
    } finally {
      setIsSyncingPayment(false);
    }
  };

  const handleDownloadInvoice = async () => {
    if (!orderId) return;
    const startedAt = Date.now();
    const intervalId = window.setInterval(() => {
      setDownloadSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    try {
      setIsDownloadingInvoice(true);
      setDownloadSeconds(0);
      const response = await apiFetch(`${API_BASE_URL}/api/orders/${orderId}/invoice`);
      if (!response.ok) {
        throw new Error('Failed to download invoice');
      }
      const blob = await response.blob();
      const contentDisposition = response.headers.get('content-disposition') || '';
      const match = contentDisposition.match(/filename="([^"]+)"/);
      const fallbackName = `invoice-${order?.order_code || order?.order_number || orderId}.pdf`;
      const filename = match?.[1] || fallbackName;

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showError('Invoice not downloaded', err);
    } finally {
      window.clearInterval(intervalId);
      setDownloadSeconds(0);
      setIsDownloadingInvoice(false);
    }
  };

  const handleRefund = async () => {
    if (!orderId) return;
    try {
      setIsRefunding(true);
      const response = await apiFetch(`${API_BASE_URL}/api/worldline/refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true'
        },
        body: JSON.stringify({ orderId })
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.error || result?.message || 'Please try again.');
      }
      toast({
        title: result?.data?.status === 'refunded' ? 'Refund successful' : 'Refund requested',
        description: result?.data?.status === 'refunded'
          ? 'The refund was processed and the order was cancelled.'
          : 'The order was cancelled. The bank is processing the refund; press Sync Payment later to see the result.',
      });
      await fetchOrder();
    } catch (e) {
      toast({
        title: 'Refund failed',
        description: e instanceof Error ? e.message : 'Unable to process the refund. Please try again.',
        variant: 'destructive',
      });
    } finally {
        setIsRefunding(false);
      }
    };

  const handleMarkCodPaid = async () => {
    if (!orderId) return;
    try {
      setIsMarkingCodPaid(true);
      const response = await apiFetch(`${API_BASE_URL}/api/payments/${orderId}/mark-paid-cod`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true'
        }
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.error || result?.message || 'Failed to mark COD as paid');
      }

      setOrder((prev: any) => {
        if (!prev) return prev;
        const payments = Array.isArray(prev.payments) ? [...prev.payments] : [];
        if (payments[0]) {
          payments[0] = { ...payments[0], status: 'paid' };
        }
        return { ...prev, payments };
      });

      toast({
        title: 'COD payment updated',
        description: 'Payment status set to Paid.'
      });
    } catch (e) {
      toast({
        title: 'Update failed',
        description: e instanceof Error ? e.message : 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsMarkingCodPaid(false);
    }
  };

  const currentPaymentMethod = order?.payments?.[0]?.method || order?.payment_method || order?.paymentMethod;
  const isCodOrder = isCodPaymentMethod(currentPaymentMethod);
  const isPaymentAlreadyPaid = String(order?.payments?.[0]?.status || '').toLowerCase() === 'paid';


  return (
    <div className="space-y-6 max-w-6xl">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <Button variant="outline" size="icon" aria-label="Back to orders" asChild>
              <Link href="/admin/orders">
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Order {order?.order_number || orderId}
                </h1>
                <Badge className={`border border-transparent ${statusTone[canonicalStatus(currentStatus)] || 'bg-muted text-foreground'}`}>
                  {canonicalStatus(currentStatus)}
                </Badge>
              </div>
              <p className="text-muted-foreground text-sm mt-1">
                {order?.created_at ? `Placed on ${new Date(order.created_at).toLocaleDateString()}` : 'Order details'}
              </p>
            </div>
          </div>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" className="gap-2" onClick={handleSyncPayment} disabled={isSyncingPayment}>
                {isSyncingPayment ? 'Syncing Payment...' : 'Sync Payment Status'}
              </Button>
              {isCodOrder && (
                <ConfirmDialog
                  title="Mark COD as paid?"
                  description="Use this only after cash is collected. This action marks the payment status as Paid."
                  confirmText={isMarkingCodPaid ? 'Updating...' : 'Yes, mark paid'}
                  cancelText="Cancel"
                  disabled={isMarkingCodPaid || isPaymentAlreadyPaid}
                  onConfirm={handleMarkCodPaid}
                  trigger={(
                    <Button variant="outline" className="gap-2" disabled={isMarkingCodPaid || isPaymentAlreadyPaid}>
                      {isMarkingCodPaid ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      {isPaymentAlreadyPaid ? 'COD Already Paid' : 'Mark COD as Paid'}
                    </Button>
                  )}
                />
              )}
              {isOwner && (
                <ConfirmDialog
                  title="Refund this payment?"
                  description="This will issue a full refund in Worldline and mark the order as cancelled. This action cannot be undone."
                  confirmText={isRefunding ? 'Refunding...' : 'Yes, refund'}
                  cancelText="Cancel"
                  confirmVariant="destructive"
                  disabled={isRefunding}
                  onConfirm={handleRefund}
                  trigger={(
                    <Button variant="outline" className="gap-2" disabled={isRefunding}>
                      {isRefunding ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                      {isRefunding ? 'Refunding...' : 'Refund'}
                    </Button>
                  )}
                />
              )}
              <Button className="gap-2" onClick={handleDownloadInvoice} disabled={isDownloadingInvoice}>
                <Download className="w-4 h-4" />
                {isDownloadingInvoice
                  ? `Downloading${downloadSeconds > 0 ? ` (${downloadSeconds}s)` : '...'}`
                  : 'Download Invoice'}
              </Button>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Total</p>
            <p className="text-xl font-semibold text-foreground mt-2">
              {formatCurrency(order?.total_amount || 0)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {order?.items?.length || 0} items
            </p>
          </div>
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Payment</p>
            {(() => {
              const rawPaymentStatus = order?.payments?.[0]?.status || 'Pending';
              const normalizedPaymentStatus = normalizeStatus(rawPaymentStatus);
              const statusValue = String(rawPaymentStatus || '').toLowerCase();
              const isRefundPending = ['refund_started', 'refund_pending'].includes(statusValue) || statusValue === 'refund pending';
              const parts = splitPaymentMethod(
                order?.payments?.[0]?.method || order?.payment_method || order?.paymentMethod,
                order?.payments?.[0]?.payment_brand,
                order?.payments?.[0]?.payment_method_type
              );
              return (
                <>
            <p className="text-base font-semibold text-foreground mt-2">
                  {parts.gateway}
            </p>
                  {parts.detail !== '-' && (
                    <p className="text-xs text-muted-foreground mt-1">{parts.detail}</p>
                  )}
            <p className="text-xs text-muted-foreground mt-1">
              {normalizedPaymentStatus}
            </p>
                  {(isRefunding || isRefundPending) && (
                    <div className="mt-2 flex items-center gap-2 text-xs text-foreground">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Refund processing...
                    </div>
                  )}
                </>
              );
            })()}
          </div>
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Delivery</p>
            <p className="text-base font-semibold text-foreground mt-2">
              {order?.shipping_method || order?.shippingMethod || 'Standard'}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {order?.address_city ? `${order.address_city}, ${order.address_country}` : 'Address pending'}
            </p>
          </div>
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Order Status</p>
            <p className="text-base font-semibold text-foreground mt-2">{normalizeStatus(currentStatus)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {order?.created_at ? new Date(order.created_at).toLocaleString() : '—'}
            </p>
          </div>
        </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-3">
              <div className="bg-card border border-border rounded-lg p-6">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-base font-semibold text-foreground">Order Status</h2>
                  <Badge className={`border border-transparent ${statusTone[canonicalStatus(currentStatus)] || 'bg-muted text-foreground'}`}>
                    {canonicalStatus(currentStatus)}
                  </Badge>
              </div>
              {isLoading && <div className="text-sm text-muted-foreground mt-4">Loading...</div>}
              {!isLoading && error && <div className="text-sm text-destructive mt-4">{error}</div>}
                <div className="mt-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                    {orderStatuses.map((status, index) => {
                      const activeStatus = canonicalStatus(currentStatus);
                      const activeIndex = statusIndex(activeStatus);
                      const isComplete = activeIndex > index;
                      const isActive = statusKey(status) === statusKey(activeStatus);
                      const isUpcoming = activeIndex !== -1 && activeIndex < index;
                      return (
                        <div key={status} className="relative flex flex-col items-center gap-2">
                          <div className="relative flex items-center w-full">
                            {index > 0 && (
                              <span
                                className={`absolute left-0 right-1/2 h-0.5 transition-colors duration-300 ${
                                  isComplete ? 'bg-primary' : 'bg-border'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                            {index < orderStatuses.length - 1 && (
                              <span
                                className={`absolute left-1/2 right-0 h-0.5 transition-colors duration-300 ${
                                  isComplete || isActive ? 'bg-primary/60' : 'bg-border'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                            <div
                              className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold transition-all duration-300 ease-out ${
                                isComplete || isActive
                                  ? 'bg-primary text-primary-foreground shadow-sm scale-105'
                                  : 'bg-muted text-muted-foreground'
                              }`}
                              aria-current={isActive ? 'step' : undefined}
                            >
                              {isComplete ? <Check className="w-4 h-4" /> : index + 1}
                            </div>
                          </div>
                          <div className="text-center">
                            <p
                              className={`text-sm font-medium transition-colors ${
                                isActive ? 'text-foreground' : isUpcoming ? 'text-muted-foreground' : 'text-foreground'
                              }`}
                            >
                              {status}
                            </p>
                            {isActive && (
                              <p className="text-xs text-primary mt-1">Currently at this stage</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              <div className="mt-6 pt-6 border-t border-border">
                <label htmlFor="update-status" className="block text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">
                  Update Status
                </label>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Select value={canonicalStatus(pendingStatus)} onValueChange={setPendingStatus}>
                    <SelectTrigger id="update-status" className="w-full bg-background text-foreground">
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        {orderStatuses.map((s) => (
                          <SelectItem
                            key={s}
                            value={s}
                          >
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      title="Save order status"
                      onClick={async () => {
                        if (!orderId || pendingStatus === currentStatus) return;
                        const isCancel = pendingStatus === 'Cancelled';
                        const isSure = await askFirst({
                          title: isCancel ? 'Cancel this order?' : `Change this order to ${pendingStatus}?`,
                          text: isCancel ? 'The products go back into stock and the customer gets an email.' : `It is now ${currentStatus}. The customer gets an email about it.`,
                          yes: isCancel ? 'Yes, cancel the order' : 'Change status', isDanger: isCancel
                        });
                        if (!isSure) return;
                        setIsSavingStatus(true);
                        try {
                          const response = await apiFetch(`${API_BASE_URL}/api/orders/${orderId}/status`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: pendingStatus })
                          });
                          const result = await response.json().catch(() => null);
                          if (!response.ok || !result?.success) {
                            throw new Error(result?.error || result?.message || 'Failed to update order status');
                          }
                          const normalized = normalizeStatus(pendingStatus);
                          setCurrentStatus(normalized);
                          setOrder((prev: any) => (prev ? { ...prev, status: normalized } : prev));
                          const emailDelivery = Array.isArray(result?.data?.email_delivery)
                            ? result.data.email_delivery
                            : [];
                          if (emailDelivery.length > 0) {
                            const summary = emailDelivery
                              .map((entry: any) => {
                                const label = String(entry?.type || 'email').replace(/_/g, ' ');
                                const to = entry?.to ? ` to ${entry.to}` : '';
                                if (entry?.queued) return `${label}: queued${to}${entry?.job_id ? ` (#${entry.job_id})` : ''}`;
                                if (entry?.sent) return `${label}: sent${to}`;
                                if (entry?.skipped) return `${label}: skipped${to}${entry?.reason ? ` (${entry.reason})` : ''}`;
                                return `${label}: failed${to}${entry?.reason ? ` (${entry.reason})` : ''}`;
                              })
                              .join(' | ');
                            toast({
                              title: 'Status updated',
                              description: summary
                            });
                          } else {
                            toast({
                              title: 'Status updated',
                              description: 'No email action was needed for this update.'
                            });
                          }
                        } catch (e) {
                          toast({
                            title: 'Status update failed',
                            description: e instanceof Error ? e.message : 'Please try again.',
                            variant: 'destructive'
                          });
                        } finally {
                          setIsSavingStatus(false);
                        }
                      }}
                    disabled={normalizeStatus(pendingStatus) === normalizeStatus(currentStatus) || isSavingStatus}
                  >
                    {isSavingStatus ? 'Saving...' : 'Save Status'}
                  </Button>
                </div>
              </div>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-6">
              <div className="bg-card border border-border rounded-lg p-6">
                <h2 className="text-base font-semibold text-foreground mb-4">Order Items</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="text-left font-medium py-2">Product</th>
                      <th className="text-center font-medium py-2">Qty</th>
                      <th className="text-right font-medium py-2">Unit</th>
                      <th className="text-right font-medium py-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(order?.items || []).map((item: any) => (
                      <tr key={item.id} className="border-b border-border last:border-b-0">
                        <td className="py-3">
                          <p className="font-medium text-foreground">{item.product_name}</p>
                          {item.variant_name && (
                            <p className="text-xs text-muted-foreground">{item.variant_name}</p>
                          )}
                        </td>
                        <td className="py-3 text-center text-foreground">{item.quantity}</td>
                        <td className="py-3 text-right text-muted-foreground">
                          {formatCurrency(item.unit_price)}
                        </td>
                        <td className="py-3 text-right font-semibold text-foreground">
                          {formatCurrency(item.total_price)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

              <div className="bg-card border border-border rounded-lg p-6">
                <h2 className="text-base font-semibold text-foreground mb-4">Payment Summary</h2>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Subtotal</span>
                  <span className="font-semibold text-foreground">{formatCurrency(order?.subtotal || 0)}</span>
                </div>
                {order && !order.prices_include_vat && (
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Tax</span>
                    <span className="font-semibold text-foreground">{formatCurrency(order.tax_amount || 0)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-foreground">Delivery Charges</span>
                  <span className="font-semibold text-foreground">{formatCurrency(order?.shipping_fee || 0)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-foreground">Coupon</span>
                  <span className="font-semibold text-foreground">
                    {order?.coupon_code || order?.couponCode
                      ? String(order?.coupon_code || order?.couponCode).toUpperCase()
                      : 'None'}
                  </span>
                </div>
                {Number(order?.discount_amount || order?.discountAmount || 0) > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-foreground">Discount</span>
                    <span className="font-semibold text-foreground">
                      -{formatCurrency(Number(order?.discount_amount || order?.discountAmount || 0))}
                    </span>
                  </div>
                )}
                <div className="border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">Total Amount</span>
                    <span className="text-xl font-bold text-primary">{formatCurrency(order?.total_amount || 0)}</span>
                  </div>
                  {vatLines(order).map(([name, amount]) => (
                    <div key={name} className="mt-1 flex items-center justify-between text-sm text-muted-foreground"><span>{name}</span><span>{amount}</span></div>
                  ))}
                </div>
                  <div className="pt-2">
                <div className="flex items-center justify-between text-sm gap-3">
                  <span className="text-muted-foreground">Payment method</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">
                        {(() => {
                          const parts = splitPaymentMethod(
                            order?.payments?.[0]?.method || order?.payment_method || order?.paymentMethod,
                            order?.payments?.[0]?.payment_brand,
                            order?.payments?.[0]?.payment_method_type
                          );
                          return parts.detail !== '-' ? `${parts.gateway} • ${parts.detail}` : parts.gateway;
                        })()}
                        </span>
                        <Badge className="tone-success px-2 py-0.5 text-xs font-semibold">
                          {order?.payments?.[0]?.status || 'Pending'}
                        </Badge>
                      </div>
                    </div>
                  </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
              <div className="bg-card border border-border rounded-lg p-6">
                <h2 className="text-base font-semibold text-foreground mb-4">Customer Details</h2>
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Name</p>
                  <p className="text-foreground font-medium">{order?.customer_name || '-'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Email</p>
                  <p className="text-foreground">{order?.customer_email || '-'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Phone</p>
                  <p className="text-foreground">{order?.customer_phone || '-'}</p>
                </div>
              </div>
            </div>

            <div className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-foreground">Delivery Address</h2>
                <Button variant="outline" size="sm" onClick={printDeliveryAddress}>Print Receipt</Button>
              </div>
              <div id="delivery-address-print">
                <div className="text-xs text-muted-foreground mb-1">Name</div>
                <div className="text-sm text-foreground mb-2">{order?.customer_name || '-'}</div>
                <div className="text-xs text-muted-foreground mb-1">Phone</div>
                <div className="text-sm text-foreground mb-2">{order?.customer_phone || '-'}</div>
                <div className="text-xs text-muted-foreground mb-1">Address</div>
                <div className="text-sm text-foreground">
                  {order?.address_street} {order?.address_house}<br />
                  {order?.address_apartment && (<>{order.address_apartment}<br /></>)}
                  {order?.address_city} - {order?.address_postal_code}<br />
                  {order?.address_country}
                </div>
                {orderDetails(order).map(([name, text]) => (
                  <div key={name} className="mt-2">
                    <div className="text-xs text-muted-foreground mb-1">{name}</div>
                    <div className="text-sm text-foreground whitespace-pre-wrap break-words">{text}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-card border border-border rounded-lg p-6">
              <h2 className="text-base font-semibold text-foreground mb-4">Timeline</h2>
              <div className="space-y-3 text-sm">
                    {(order?.status_history || []).map((entry: any) => (
                      <div key={entry.id}>
                    <p className="font-medium text-foreground">{canonicalStatus(entry.status)}</p>
                    <p className="text-xs text-muted-foreground">
                      {entry.changed_at ? new Date(entry.changed_at).toLocaleString() : ''}
                    </p>
                  </div>
                ))}
                {(!order?.status_history || order.status_history.length === 0) && (
                  <div className="text-xs text-muted-foreground">No timeline available.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
  );
}
import { apiFetch } from '@/lib/api-client';
import { useIsOwner } from '@/lib/admin-role';
import { showError } from '@/lib/show-error';
