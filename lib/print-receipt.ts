import { formatCurrency } from '@/lib/currency';
import { vatLines } from '@/lib/vat';

/** HTML in which every value is shown as plain text. Names and notes come from customers and must never act as code. */
class Html {
  constructor(readonly text: string) {}
}
const toText = (value: unknown): string => {
  if (value instanceof Html) return value.text;
  if (Array.isArray(value)) return value.map(toText).join('');
  return String(value ?? '').replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);
};
const html = (parts: TemplateStringsArray, ...values: unknown[]) =>
  new Html(parts.reduce((text, part, index) => text + toText(values[index - 1]) + part));

/** The extra details a customer can fill in at the checkout. */
export const orderDetails = (order: any): Array<[string, string]> =>
  ([
    ['Delivery instructions', order?.delivery_notes],
    ['Company', order?.company_name],
    ['VAT number', order?.vat_number]
  ] as Array<[string, string]>).filter(([, text]) => text);

export const receiptHtml = (order: any, { status, paymentLine }: { status: string; paymentLine: string }) => {
  const items: any[] = Array.isArray(order.items) ? order.items : [];
  const details = orderDetails(order);
  const orderNumber = order.order_number || order.order_code || order.id;
  const placedAt = order.created_at ? new Date(order.created_at).toLocaleString() : '';
  const addressLines = [
    `${order.address_street || ''} ${order.address_house || ''}`.trim(),
    order.address_apartment,
    `${order.address_city || ''} ${order.address_postal_code ? `- ${order.address_postal_code}` : ''}`.trim(),
    order.address_country
  ].filter(Boolean);
  return html`
      <html>
        <head>
          <title>Order Receipt</title>
          <style>
            * { box-sizing: border-box; }
            body { font-family: "Inter", Arial, sans-serif; padding: 32px; color: #111827; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; }
            .title { font-size: 20px; font-weight: 700; }
            .muted { color: #6b7280; font-size: 12px; }
            .section { border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
            .section h3 { margin: 0 0 12px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.08em; color: #6b7280; }
            .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
            .line { font-size: 14px; margin: 0 0 6px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th, td { padding: 10px 6px; border-bottom: 1px solid #e5e7eb; }
            th { text-align: left; color: #6b7280; font-weight: 600; text-transform: uppercase; font-size: 11px; letter-spacing: 0.08em; }
            td { vertical-align: top; }
            .right { text-align: right; }
            .total-row td { font-weight: 700; }
            .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #eef2ff; color: #4338ca; font-size: 11px; font-weight: 600; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="title">Order Receipt</div>
              <div class="muted">Order ${orderNumber}</div>
              <div class="muted">${placedAt}</div>
            </div>
            <div class="badge">${status}</div>
          </div>

          <div class="section">
            <h3>Customer & Delivery</h3>
            <div class="grid">
              <div>
                <p class="line"><strong>Name:</strong> ${order.customer_name || '-'}</p>
                <p class="line"><strong>Phone:</strong> ${order.customer_phone || '-'}</p>
                <p class="line"><strong>Email:</strong> ${order.customer_email || '-'}</p>
              </div>
              <div>
                <p class="line"><strong>Address:</strong></p>
                ${addressLines.map((line) => html`<p class="line">${line}</p>`)}
              </div>
            </div>
            ${details.map(([name, text]) => html`<p class="line"><strong>${name}:</strong> ${text}</p>`)}
          </div>

          <div class="section">
            <h3>Order Items</h3>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th class="right">Qty</th>
                  <th class="right">Unit</th>
                  <th class="right">Total</th>
                </tr>
              </thead>
              <tbody>
                ${items.map((item) => html`
                  <tr>
                    <td>
                      <div>${item.product_name || '-'}</div>
                      ${item.variant_name ? html`<div class="muted">${item.variant_name}</div>` : ''}
                    </td>
                    <td class="right">${item.quantity || 0}</td>
                    <td class="right">${formatCurrency(item.unit_price || 0)}</td>
                    <td class="right">${formatCurrency(item.total_price || 0)}</td>
                  </tr>
                `)}
              </tbody>
            </table>
          </div>

          <div class="section">
            <h3>Payment Summary</h3>
            <table>
              <tbody>
                <tr>
                  <td>Subtotal</td>
                  <td class="right">${formatCurrency(order.subtotal || 0)}</td>
                </tr>
                ${order.prices_include_vat ? '' : html`<tr>
                  <td>Tax</td>
                  <td class="right">${formatCurrency(order.tax_amount || 0)}</td>
                </tr>`}
                <tr>
                  <td>Delivery</td>
                  <td class="right">${formatCurrency(order.shipping_fee || 0)}</td>
                </tr>
                <tr>
                  <td>Discount</td>
                  <td class="right">-${formatCurrency(Number(order.discount_amount || order.discountAmount || 0))}</td>
                </tr>
                <tr class="total-row">
                  <td>Total</td>
                  <td class="right">${formatCurrency(order.total_amount || 0)}</td>
                </tr>
                ${vatLines(order).map(([name, amount]) => html`<tr><td class="muted">${name}</td><td class="right muted">${amount}</td></tr>`)}
                <tr>
                  <td>Payment Method</td>
                  <td class="right">${paymentLine}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); };
          </script>
        </body>
      </html>
    `.text;
};
