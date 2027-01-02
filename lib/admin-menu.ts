import {
  BarChart3, BookOpen, Gift, Percent, Boxes, Clock, CreditCard, FileText, Grid, History, Layers, LayoutDashboard, ListTree, Package, ScrollText,
  Settings, ShoppingBasket, ShoppingCart, Star, Tag, Trash2, Truck, Users, UtensilsCrossed, type LucideIcon
} from 'lucide-react';

export type MenuItem = { label: string; href: string; icon: LucideIcon; also?: string[] };
export type MenuGroup = { id: string; label: string; items: MenuItem[] };

export const DASHBOARD: MenuItem = { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard };

/** The menu, grouped by what you come to do. `also`: pages without their own link that belong to this one. */
export const MENU: MenuGroup[] = [
  {
    id: 'sales',
    label: 'Orders & Customers',
    items: [
      { label: 'Orders', href: '/admin/orders', icon: ShoppingCart },
      { label: 'Payments', href: '/admin/payments', icon: CreditCard },
      { label: 'Customers', href: '/admin/customers', icon: Users },
      { label: 'Support', href: '/admin/support', icon: ScrollText },
      { label: 'Reviews', href: '/admin/reviews', icon: Star }
    ]
  },
  {
    id: 'catalog',
    label: 'Products & Offers',
    items: [
      { label: 'Products', href: '/admin/products', icon: Package },
      { label: 'Special Products', href: '/admin/special-products', icon: ShoppingBasket },
      { label: 'Pricing', href: '/admin/pricing', icon: Clock },
      { label: 'Coupons', href: '/admin/coupons', icon: Tag },
      { label: 'Welcome Offer', href: '/admin/welcome-offer', icon: Gift }
    ]
  },
  // The lists that products and orders read from. Made once, changed rarely.
  {
    id: 'master',
    label: 'Masters',
    items: [
      { label: 'Categories', href: '/admin/categories', icon: Layers },
      { label: 'Subcategories', href: '/admin/subcategories', icon: ListTree },
      { label: 'Special Categories', href: '/admin/special-categories', icon: UtensilsCrossed },
      { label: 'Inventory', href: '/admin/inventory', icon: Boxes },
      { label: 'VAT Rates', href: '/admin/vat-rates', icon: Percent },
      { label: 'Shipping', href: '/admin/shipping', icon: Truck }
    ]
  },
  {
    id: 'website',
    label: 'Website',
    items: [
      { label: 'Home Sections', href: '/admin/home-sections', icon: Grid },
      { label: 'Content', href: '/admin/content', icon: FileText, also: ['/admin/about', '/admin/contact'] },
      { label: 'Docs', href: '/admin/docs', icon: BookOpen }
    ]
  },
  {
    id: 'manage',
    label: 'Manage',
    items: [
      { label: 'Reports', href: '/admin/reports', icon: BarChart3 },
      { label: 'Activity Logs', href: '/admin/audit-logs', icon: History },
      { label: 'Recycle Bin', href: '/admin/trash', icon: Trash2 },
      { label: 'Settings', href: '/admin/settings', icon: Settings }
    ]
  }
];

export const isOn = (pathname: string, { href, also = [] }: MenuItem) =>
  [href, ...also].some((page) => pathname === page || pathname.startsWith(`${page}/`));
