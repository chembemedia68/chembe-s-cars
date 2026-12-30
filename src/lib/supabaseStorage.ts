import { supabase } from '../supabaseClient';

export const STORAGE_BUCKET = 'app-files';
const SIGNED_URL_TTL_SECONDS = 3600; // 1 hour
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_IMAGE_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

// In-memory cache so cards/thumbnails reuse valid signed URLs without extra API calls
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

/**
 * Returns true if `value` is a Supabase Storage object path (not an external URL,
 * data URI, blob URL, or root-relative asset path).
 */
export function isStoragePath(value: string | null | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/')
  ) {
    return false;
  }
  return trimmed.includes('/');
}

function sanitizeSegment(segment: string): string {
  const cleaned = segment.trim().replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-');
  return cleaned || 'item';
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Upload a car image (or file) to the private "app-files" Supabase Storage bucket.
 * Path structure strictly enforces:
 *   ${auth.uid()}/${featureName}/${itemId}/${uuid}.${extension}
 */
export async function uploadAppFile(params: {
  file: File;
  featureName: string;
  itemId: string;
}): Promise<{ path: string; signedUrl: string } | { error: string }> {
  const { file, featureName, itemId } = params;

  const { data: userData, error: userError } = await supabase.auth.getUser();
  const userId = userData?.user?.id;
  if (userError || !userId) {
    return { error: 'Please sign in before uploading files.' };
  }

  const mappedExt = ALLOWED_IMAGE_TYPES.get(file.type.toLowerCase());
  if (!mappedExt) {
    return { error: 'Please choose a valid image file (JPG, PNG, WebP, or GIF).' };
  }

  if (file.size <= 0) {
    return { error: 'Selected file is empty.' };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { error: 'File is too large. Maximum size is 10 MB.' };
  }

  const safeFeature = sanitizeSegment(featureName);
  const safeItemId = sanitizeSegment(itemId);
  const path = `${userId}/${safeFeature}/${safeItemId}/${generateUuid()}.${mappedExt}`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return { error: uploadError.message || 'Upload failed. Check bucket policies.' };
  }

  const signedUrl = await getSignedFileUrl(path);
  return { path, signedUrl: signedUrl ?? '' };
}

/**
 * Generate (and briefly cache) a signed URL for a file stored in the private
 * "app-files" bucket. If `pathOrUrl` is already an external URL, returns it as-is.
 */
export async function getSignedFileUrl(pathOrUrl: string | null | undefined): Promise<string | null> {
  if (!pathOrUrl) return null;
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return null;
  if (!isStoragePath(trimmed)) return trimmed;

  const cached = signedUrlCache.get(trimmed);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.url;
  }

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(trimmed, SIGNED_URL_TTL_SECONDS);

  if (!error && data?.signedUrl) {
    signedUrlCache.set(trimmed, {
      url: data.signedUrl,
      expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000,
    });
    return data.signedUrl;
  }

  // Fallback for regular/logged-out shoppers viewing public vehicle photos
  const parts = trimmed.split('/');
  if (parts[1] === 'vehicles') {
    const { data: publicData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(trimmed);
    if (publicData?.publicUrl) {
      signedUrlCache.set(trimmed, {
        url: publicData.publicUrl,
        expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000,
      });
      return publicData.publicUrl;
    }
  }

  if (error) {
    console.warn('[Supabase Storage] Could not create signed URL:', error.message);
  }
  return null;
}

/**
 * Downloads a file stored in "app-files" as a Blob so callers like the PDF
 * exporter can embed the exact image without CORS/tainted-canvas failures.
 */
export async function downloadAppFileBlob(pathOrUrl: string | null | undefined): Promise<Blob | null> {
  if (!pathOrUrl) return null;
  const trimmed = pathOrUrl.trim();
  if (!trimmed || !isStoragePath(trimmed)) return null;

  try {
    const { data, error } = await supabase.storage.from(STORAGE_BUCKET).download(trimmed);
    if (!error && data && data.size > 0) {
      return data;
    }
  } catch {
    // Fall through to signed/public URL fetch
  }

  const resolvedUrl = await getSignedFileUrl(trimmed);
  if (!resolvedUrl) return null;

  try {
    const response = await fetch(resolvedUrl, { mode: 'cors', cache: 'no-store' });
    if (!response.ok) return null;
    const blob = await response.blob();
    return blob.size > 0 ? blob : null;
  } catch {
    return null;
  }
}

/**
 * Upload multiple image files in sequence to app-files under
 *   ${auth.uid()}/${featureName}/${itemId}/${uuid}.${extension}
 */
export async function uploadMultipleAppFiles(params: {
  files: File[];
  featureName: string;
  itemId: string;
  maxCount?: number;
}): Promise<{ paths: string[]; errors: string[] }> {
  const { files, featureName, itemId, maxCount = 8 } = params;
  const selected = files.slice(0, maxCount);
  const paths: string[] = [];
  const errors: string[] = [];

  for (const file of selected) {
    const result = await uploadAppFile({ file, featureName, itemId });
    if ('error' in result) {
      errors.push(`${file.name}: ${result.error}`);
    } else {
      paths.push(result.path);
    }
  }

  return { paths, errors };
}

/**
 * Delete a file from the private "app-files" bucket and evict it from cache.
 * Safely skips external URLs.
 */
export async function deleteAppFile(
  pathOrUrl: string | null | undefined
): Promise<{ ok: boolean; error?: string }> {
  if (!isStoragePath(pathOrUrl)) {
    return { ok: true };
  }
  const trimmed = pathOrUrl!.trim();
  signedUrlCache.delete(trimmed);

  const { error } = await supabase.storage.from(STORAGE_BUCKET).remove([trimmed]);
  if (error) {
    console.warn('[Supabase Storage] Failed to delete file:', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
