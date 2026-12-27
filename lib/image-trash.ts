import { API_BASE_URL, apiFetch } from '@/lib/api-client';

export type TrashedImage = {
  name: string;
  originalPath: string;
  deletedAt: string;
  deletedBy: string;
  publicUrl: string;
};

const BATCH_SIZE = 100;

const send = async (path: string, method: string, body: unknown) => {
  const response = await apiFetch(`${API_BASE_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const json = await response.json();
  if (!json.success) throw new Error(json.error || 'Request failed');
  return json.data;
};

/** Moves images to the recycle bin, in batches. Returns how many could not be moved. */
export const moveImagesToBin = async (
  paths: string[],
  onBatch: (moved: string[]) => void
): Promise<number> => {
  let failed = 0;
  for (let i = 0; i < paths.length; i += BATCH_SIZE) {
    const result = await send('/api/storage', 'DELETE', { paths: paths.slice(i, i + BATCH_SIZE) });
    onBatch(result.moved);
    failed += result.failed.length;
  }
  return failed;
};

export const fetchTrashedImages = async (): Promise<TrashedImage[]> => {
  const response = await apiFetch(`${API_BASE_URL}/api/storage/trash`);
  const json = await response.json();
  if (!json.success) throw new Error(json.error || 'Unable to load the recycle bin');
  return json.data;
};

/** Restores images, in batches. Returns how many could not be restored. */
export const restoreImages = async (names: string[]): Promise<number> => {
  let failed = 0;
  for (let i = 0; i < names.length; i += BATCH_SIZE) {
    const result = await send('/api/storage/restore', 'POST', { names: names.slice(i, i + BATCH_SIZE) });
    failed += result.failed.length;
  }
  return failed;
};
