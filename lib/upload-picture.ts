import { API_BASE_URL, apiFetch } from './api-client';

const MAX_BYTES = 2 * 1024 * 1024;

/** Sends a picture to the storage and gives back its address. Throws an error that can be shown when it is refused. */
export const uploadPicture = async (file: File, folder: string): Promise<string> => {
  if (file.size > MAX_BYTES) throw new Error('Please choose a picture smaller than 2 MB.');
  const body = new FormData();
  body.append('file', file);
  body.append('fileName', file.name);
  body.append('contentType', file.type);
  body.append('folder', folder);
  const response = await apiFetch(`${API_BASE_URL}/api/storage`, { method: 'POST', body });
  const result = await response.json();
  if (!result.success) throw new Error(result.error || 'Upload failed');
  return result.data.publicUrl;
};
