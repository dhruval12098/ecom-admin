const PUBLIC_MARKER = '/object/public/ecommerce/';

/**
 * Turns an image address into its path in storage.
 * Comparing paths still works if the storage address itself has changed.
 */
export const toStoragePath = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  const url = value.trim();
  const start = url.indexOf(PUBLIC_MARKER);
  const path = (start === -1 ? url : url.slice(start + PUBLIC_MARKER.length)).split('?')[0];
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};
