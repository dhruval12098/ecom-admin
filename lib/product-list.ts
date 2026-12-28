export type ListProduct = {
  id: number;
  name: string;
  sku: string | null;
  price: number;
  subcategory_id: number;
  status: string | null;
  stock: number;
  variants: number;
  low_stock_level: number | null;
  shipping_method: string | null;
  image_url: string | null;
};
export type CategoryNode = { id: number; name: string; status: string | null; subcategories: { id: number; name: string }[] };

export type ProductFilters = { search: string; status: 'all' | 'active' | 'inactive'; category: string; stock: 'any' | 'in' | 'low' | 'out'; missing: 'none' | 'price' | 'picture' };
export const NO_FILTERS: ProductFilters = { search: '', status: 'all', category: 'all', stock: 'any', missing: 'none' };

export const isPublished = (product: Pick<ListProduct, 'status'>) => String(product.status || 'active').toLowerCase() === 'active';
export const stockLevel = ({ stock, low_stock_level: low }: Pick<ListProduct, 'stock' | 'low_stock_level'>): 'in' | 'low' | 'out' => {
  if (stock <= 0) return 'out';
  return stock < Number(low ?? 10) ? 'low' : 'in';
};

/** Which category and subcategory a product is in, by the subcategory number. */
export const placeOf = (categories: CategoryNode[]) => {
  const places = new Map<number, { category: CategoryNode; subcategory: string }>();
  for (const category of categories) for (const sub of category.subcategories) places.set(sub.id, { category, subcategory: sub.name });
  return places;
};

export const filterProducts = (products: ListProduct[], filters: ProductFilters, places: ReturnType<typeof placeOf>) => {
  const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
  return products.filter((product) => {
    const place = places.get(product.subcategory_id);
    if (filters.status !== 'all' && isPublished(product) !== (filters.status === 'active')) return false;
    if (filters.category !== 'all' && String(place?.category.id) !== filters.category) return false;
    if (filters.stock !== 'any' && stockLevel(product) !== filters.stock) return false;
    if (filters.missing === 'price' && Number(product.price) > 0) return false;
    if (filters.missing === 'picture' && product.image_url) return false;
    const text = `${product.name} ${product.sku || ''} ${place?.category.name || ''} ${place?.subcategory || ''}`.toLowerCase();
    // The number of a product only when it is typed completely, or "07" would also find number 107.
    return words.every((word) => text.includes(word) || word === String(product.id));
  });
};
