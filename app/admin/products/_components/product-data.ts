import { API_BASE_URL, apiFetch } from '@/lib/api-client';

export type Variant = { key: string; id?: number; name: string; type: string; price: string; discount: string; stock: string; sku: string };
export type ProductForm = {
  name: string; description: string; weight: string; origin: string;
  category: string; subcategory: string;
  price: string; discount: string; stock: string; sku: string;
  status: 'active' | 'inactive';
  isFree: boolean; vatRate: string;
  image: string; gallery: string[];
  hasVariants: boolean; variants: Variant[]; mainVariant: string;
};
/** What was already in the database, so a save changes only what is different. */
export type Saved = { id?: number; name?: string; slug?: string; price?: number; discount?: string; originalPrice?: number | null; gallery: string[]; stock?: string; variants: Variant[] };

export const NEW_VARIANT = { name: '', type: 'size', price: '', discount: '', stock: '', sku: '' };
export const NEW_PRODUCT: ProductForm = {
  name: '', description: '', weight: '', origin: '', category: '', subcategory: '', price: '', discount: '', stock: '', sku: '', status: 'active',
  isFree: false, vatRate: '', image: '', gallery: [], hasVariants: false, variants: [], mainVariant: ''
};
export const MOST_PICTURES = 6;

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
const percent = (value: unknown) => {
  const number = Number.parseFloat(text(value).replace(/[^0-9.]/g, ''));
  return number > 0 ? String(number) : '';
};
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** "500 g" and "1 kg" in grams, to put weights in order. */
const grams = ({ type, name }: Variant) => {
  if (type !== 'weight') return Infinity;
  const [, amount, unit] = /(\d+(?:\.\d+)?)\s*(kg|g)\b/i.exec(name) || [];
  return amount ? Number(amount) * (unit.toLowerCase() === 'kg' ? 1000 : 1) : Number.MAX_SAFE_INTEGER;
};
/** Weights first, from light to heavy. The others stay in the order they were added. */
export const inOrder = (variants: Variant[]) => variants.map((variant, at) => ({ variant, at, weight: grams(variant) }))
  .sort((a, b) => (a.weight === b.weight ? a.at - b.at : a.weight - b.weight)).map(({ variant }) => variant);

export const mainOf = (form: ProductForm) => form.variants.find(({ key }) => key === form.mainVariant) || form.variants[0];

/** The crossed-out price that belongs to a price and a discount. Customers pay the price itself. */
export const oldPrice = (price: string | number, discount: string | number) => {
  const [now, off] = [Number(price || 0), Number(discount || 0)];
  return now > 0 && off > 0 ? now + (now * off) / 100 : null;
};
const discountFields = (price: string | number, discount: string) => {
  const originalPrice = oldPrice(price, discount);
  return { originalPrice, discountPercentage: originalPrice ? `${Number(discount)}% Off` : null, discountColor: originalPrice ? 'bg-red-500' : null };
};

export const send = async (path: string, method = 'GET', body?: object) => {
  const response = await apiFetch(`${API_BASE_URL}${path}`, body && { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } || { method });
  const result = await response.json();
  if (!result.success) throw new Error(result.error || 'The server refused this.');
  return result.data;
};

export const uploadPicture = async (file: File, kind: 'main' | 'gallery'): Promise<string> => {
  const data = new FormData();
  data.append('file', file);
  data.append('fileName', file.name);
  data.append('contentType', file.type);
  const response = await apiFetch(`${API_BASE_URL}/api/products/upload-${kind}`, { method: 'POST', body: data });
  const result = await response.json();
  if (!result.success) throw new Error(result.error || 'Upload failed');
  return result.data.publicUrl;
};

export const loadProduct = async (id: string): Promise<{ form: ProductForm; saved: Saved }> => {
  const product = await send(`/api/products/${id}`);
  const variants = inOrder((product.variants || []).map((variant: Record<string, unknown>) => ({
    key: String(variant.id), id: Number(variant.id), name: text(variant.name), type: text(variant.type) || 'size', price: text(variant.price),
    discount: percent(variant.discountPercentage), stock: text(variant.stockQuantity ?? 0), sku: text(variant.sku)
  })));
  const main = variants.find((variant) => variant.id === Number(product.main_variant_id)) || variants.find((variant) => Number(variant.price) === Number(product.price)) || variants[0];
  const discount = percent(product.discount_percentage);
  const gallery: string[] = (product.imageGallery || []).filter(Boolean);
  return {
    form: {
      name: text(product.name), description: text(product.description), weight: text(product.weight), origin: text(product.origin),
      category: text(product.category_id), subcategory: text(product.subcategory_id),
      price: Number(product.price) > 0 ? text(product.price) : '', discount, stock: text(product.stock_quantity ?? 0), sku: text(product.sku),
      status: text(product.status || 'active').toLowerCase() === 'active' ? 'active' : 'inactive',
      isFree: text(product.shipping_method).toLowerCase() === 'free', vatRate: text(product.vat_rate_id),
      image: text(product.image_url), gallery, hasVariants: variants.length > 0, variants, mainVariant: main?.key || ''
    },
    saved: { id: product.id, name: product.name, slug: product.slug, price: Number(product.price), discount, originalPrice: product.original_price, gallery, stock: text(product.stock_quantity ?? 0), variants }
  };
};

/** The stock is only sent when it was changed here. Otherwise items that were sold while the form was open would come back. */
const stockFields = (now: string, was?: string) => (Number(now || 0) === Number(was ?? NaN) ? {} : { stockQuantity: Number(now || 0), ...(was === undefined ? {} : { stockWas: Number(was) }) });

const toBody = (form: ProductForm, saved: Saved, mainVariantId: number | null) => {
  const main = form.hasVariants ? mainOf(form) : undefined;
  const price = Number((main ? main.price : form.price) || 0);
  const isStockChanged = Number(form.stock || 0) !== Number(saved.stock ?? NaN) || (Boolean(main) && form.variants.some(({ key, stock }) => stock !== saved.variants.find((old) => old.key === key)?.stock));
  const pricing = discountFields(price, main ? '' : form.discount);
  // The crossed-out price stays as it is while the price and the discount are not changed.
  if (!main && saved.originalPrice && saved.price === price && saved.discount === form.discount) pricing.originalPrice = Number(saved.originalPrice);
  return {
    subcategoryId: Number(form.subcategory),
    name: form.name,
    // The web address stays the same as long as the name does, so links and Google keep working.
    slug: saved.slug && saved.name === form.name ? saved.slug : slugify(form.name),
    description: form.description,
    weight: form.weight.trim(),
    origin: form.origin.trim(),
    price,
    ...pricing,
    imageUrl: form.image || null,
    inStock: isStockChanged ? Number(form.stock) > 0 || (Boolean(main) && form.variants.some((variant) => Number(variant.stock) > 0)) : undefined,
    ...stockFields(form.stock, saved.stock),
    sku: form.sku || null,
    vatRateId: form.vatRate ? Number(form.vatRate) : null,
    shippingMethod: form.isFree ? 'free' : null,
    mainVariantId,
    status: form.status
  };
};

/**
 * Saves the product, then its pictures and variants. `saved` is kept up to date on the way,
 * so when something fails and "save" is pressed again, nothing is added twice.
 */
export const saveProduct = async (form: ProductForm, saved: Saved) => {
  const main = form.hasVariants ? mainOf(form) : undefined;
  const idOf = (variant?: Variant) => variant && (variant.id ?? saved.variants.find(({ key }) => key === variant.key)?.id);
  const firstMain = idOf(main) ?? null;
  const product = saved.id ? await send(`/api/products/${saved.id}`, 'PUT', toBody(form, saved, firstMain)) : await send('/api/products', 'POST', toBody(form, saved, null));
  const isNew = !saved.id;
  saved.id = product.id;
  saved.slug = product.slug;
  saved.name = product.name;
  saved.stock = form.stock;

  if (JSON.stringify(form.gallery) !== JSON.stringify(saved.gallery)) {
    await send(`/api/products/${saved.id}/images`, 'PUT', { images: form.gallery });
    saved.gallery = form.gallery;
  }

  const variants = form.hasVariants ? inOrder(form.variants) : [];
  for (const gone of saved.variants.filter(({ key }) => !variants.some((variant) => variant.key === key))) {
    await send(`/api/products/variants/${gone.id}`, 'DELETE');
    saved.variants = saved.variants.filter(({ key }) => key !== gone.key);
  }
  for (const [sortOrder, variant] of variants.entries()) {
    const body = {
      name: variant.name, type: variant.type, price: Number(variant.price), ...discountFields(variant.price, variant.discount),
      ...stockFields(variant.stock, saved.variants.find(({ key }) => key === variant.key)?.stock), sku: variant.sku || null, sortOrder
    };
    const id = idOf(variant);
    if (id) {
      await send(`/api/products/variants/${id}`, 'PUT', body);
      saved.variants = saved.variants.map((old) => (old.key === variant.key ? { ...variant, id } : old));
    }
    else saved.variants = [...saved.variants, { ...variant, id: (await send(`/api/products/${saved.id}/variants`, 'POST', body)).id }];
  }
  const lastMain = idOf(main) ?? null;
  if (lastMain !== (isNew ? null : firstMain)) await send(`/api/products/${saved.id}`, 'PUT', toBody(form, saved, lastMain));
};
