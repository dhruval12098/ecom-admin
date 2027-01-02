import { readApi } from './api-client';
import { toStoragePath } from './storage-path';

/** Every place that can show a picture, and the fields that hold it. */
const PLACES: Record<string, string[]> = {
  '/api/hero-slides': ['image_url', 'mobile_image_url'],
  '/api/trends': ['image_url'],
  '/api/products/list': ['image_url'],
  '/api/product-images': ['image_url'],
  '/api/deleted-products': ['pictures'],
  '/api/special-products': ['image_url'],
  '/api/special-categories': ['image_url'],
  '/api/special-subcategories': ['image_url'],
  '/api/categories?includeInactive=true&includeEmpty=true': ['image', 'image_url', 'imageUrl'],
  '/api/subcategories': ['image_url', 'imageUrl'],
  '/api/about-story': ['image_url'],
  '/api/founders': ['image_url'],
  '/api/leadership': ['image_url'],
  '/api/homepage-section-defs?include_inactive=1': ['image_url'],
  '/api/settings': ['logo_url']
};

/** The storage paths of all pictures that are in use. Fails when one place cannot be read, so that no used picture looks unused. */
export const loadUsedPictures = async () => {
  const paths = await Promise.all(
    Object.entries(PLACES).map(async ([address, fields]) => {
      const rows = [(await readApi(address)) ?? []].flat();
      return rows.flatMap((row) => fields.flatMap((field) => [row?.[field]].flat().map(toStoragePath)));
    })
  );
  return new Set(paths.flat().filter(Boolean));
};
