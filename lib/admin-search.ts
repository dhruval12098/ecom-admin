import { DASHBOARD, MENU } from './admin-menu';
import type { Row } from './find';

export type Found = { key: string; label: string; note: string; href: string };
export type FoundGroup = { name: string; found: Found[] };
type Feature = { label: string; note: string; href: string; words?: string; isForOwner?: boolean };

/** Other words people use for the pages of the menu. */
const WORDS: Record<string, string> = {
  '/admin/dashboard': 'home overview revenue sales today',
  '/admin/orders': 'sales invoice receipt print delivery status cash',
  '/admin/payments': 'money paid refund worldline card',
  '/admin/customers': 'people users buyers accounts email phone',
  '/admin/support': 'tickets help questions complaints',
  '/admin/reviews': 'ratings stars comments',
  '/admin/products': 'items groceries price picture barcode sku variants sizes',
  '/admin/special-products': 'meals tulsi rasoi food dishes menu',
  '/admin/pricing': 'discount sale scheduled planned price campaign tulsi deals',
  '/admin/coupons': 'discount code promo voucher',
  '/admin/welcome-offer': 'pop-up popup newsletter subscribers first order discount code',
  '/admin/categories': 'groups menu master',
  '/admin/subcategories': 'groups menu master',
  '/admin/special-categories': 'meals tulsi rasoi labels pickup master',
  '/admin/inventory': 'stock quantity low out of stock master',
  '/admin/vat-rates': 'tax btw percentage master',
  '/admin/shipping': 'delivery zones postcode postal code free cost master',
  '/admin/home-sections': 'homepage top seller best deal new arrivals banner order',
  '/admin/content': 'website text pictures',
  '/admin/docs': 'terms privacy returns policy legal pages',
  '/admin/reports': 'sales vat export excel csv statistics',
  '/admin/audit-logs': 'history who changed',
  '/admin/trash': 'deleted restore undo',
  '/admin/settings': 'configuration options'
};

/** What can be done inside a page, and pages without a line in the menu. */
const INSIDE: Feature[] = [
  { label: 'Add product', note: 'Products', href: '/admin/products/add', words: 'new create' },
  { label: 'Add special product', note: 'Special Products', href: '/admin/special-products/add', words: 'new create meal' },
  { label: 'Add category', note: 'Categories', href: '/admin/categories/add', words: 'new create' },
  { label: 'Add special category', note: 'Special Categories', href: '/admin/special-categories/add', words: 'new create' },
  { label: 'Add coupon', note: 'Coupons', href: '/admin/coupons/add', words: 'new create discount code' },
  { label: 'Plan a price', note: 'Pricing', href: '/admin/pricing/add', words: 'new add create discount sale' },
  { label: 'Hero pictures', note: 'Content', href: '/admin/content?tab=hero', words: 'slider slides banner homepage' },
  { label: 'Hero recycle bin', note: 'Content', href: '/admin/content/hero-trash', words: 'deleted slides restore' },
  { label: 'Offer bar', note: 'Content', href: '/admin/content?tab=offer', words: 'announcement message top marquee' },
  { label: 'Trends', note: 'Content', href: '/admin/content?tab=trends', words: 'homepage' },
  { label: 'Our Story', note: 'Content, About', href: '/admin/about/our-story', words: 'about us history' },
  { label: 'Founders', note: 'Content, About', href: '/admin/about/founders', words: 'about us' },
  { label: 'Leadership team', note: 'Content, About', href: '/admin/about/leadership', words: 'about us' },
  { label: 'Business information', note: 'Content, Contact', href: '/admin/contact/business-info', words: 'address phone opening hours' },
  { label: 'Contact messages', note: 'Content, Contact', href: '/admin/contact/inquiries', words: 'inquiries questions' },
  { label: 'My login and password', note: 'Settings', href: '/admin/settings', words: 'change email account two-step security' },
  { label: 'Store details', note: 'Settings', href: '/admin/settings#store', words: 'name address phone', isForOwner: true },
  { label: 'Logo', note: 'Settings', href: '/admin/settings#logo', words: 'picture brand', isForOwner: true },
  { label: 'VAT and currency', note: 'Settings', href: '/admin/settings#tax', words: 'tax btw euro', isForOwner: true },
  { label: 'Cash orders', note: 'Settings', href: '/admin/settings#orders', words: 'cash on delivery hours cancel', isForOwner: true },
  { label: 'Delivery note', note: 'Settings', href: '/admin/settings#delivery', words: 'shipping text', isForOwner: true },
  { label: 'Homepage headline', note: 'Settings', href: '/admin/settings#homepage', words: 'text title', isForOwner: true },
  { label: 'Email server', note: 'Settings', href: '/admin/settings#email', words: 'smtp mail', isForOwner: true },
  { label: 'Team logins', note: 'Settings', href: '/admin/settings#logins', words: 'staff users admins two-step', isForOwner: true },
  { label: 'Maintenance mode', note: 'Settings', href: '/admin/settings#maintenance', words: 'close shop closed preview link', isForOwner: true }
];

const FEATURES: Feature[] = [
  { ...DASHBOARD, note: 'Page', words: WORDS[DASHBOARD.href] },
  ...MENU.flatMap(({ label: note, items }) => items.map(({ label, href }) => ({ label, href, note, words: WORDS[href] }))),
  ...INSIDE
];

/** Pages and actions this login may open. */
export const toFeatureRows = (isOwner: boolean, mayOpen: (href: string) => boolean): Row<Found>[] =>
  FEATURES.filter(({ href, isForOwner }) => (isOwner || !isForOwner) && mayOpen(href))
    .map(({ label, note, href, words = '' }) => ({ item: { key: `page ${href} ${label}`, label, note, href }, label, more: `${note} ${words}` }));

/** Shown before anything is typed. */
const OFTEN = ['/admin/orders', '/admin/products/add', '/admin/inventory', '/admin/customers', '/admin/reports'];
export const pickOften = (rows: Row<Found>[]): Found[] => OFTEN.flatMap((href) => rows.filter(({ item }) => item.href === href).map(({ item }) => item));
