import type { WorldPageData } from '@shared/types.ts';
import { MAX_FILE_BYTES } from './WorldPage.store.ts';

/** 512 KB, 3.4 MB */
export const sizeLabel = (bytes: number): string =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// Sends the file as it is, its name in the query; the server reads its text. Resolves to the world after it.
export async function uploadFile(worldId: string, file: File): Promise<WorldPageData> {
  if (file.size > MAX_FILE_BYTES) throw new Error('הקובץ גדול מ-10MB');
  const res = await fetch(`/api/worlds/${worldId}/files?name=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `שגיאה ${res.status}`);
  return data;
}
