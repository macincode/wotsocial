/**
 * Media library client.
 *
 * The generators return base64 data URLs, which no social platform can fetch —
 * Instagram, the Meta Marketing API and WhatsApp all pull media from a URL on
 * their own servers. Everything generated goes through here on its way to
 * being publishable.
 */
import { authFetch } from '../apiClient';
import { auth } from '../auth';
import { IntegrationError } from './integrationsApi';

export interface MediaAssetRecord {
  id: string;
  brandId: string;
  title: string;
  url: string;
  type: 'image' | 'video';
  source: string;
  mimeType: string;
  bytes: number;
  storageKey: string;
  tags: string[];
  folder: string;
  createdAt: string;
}

/** Same-origin preview for local files; public URL stays on `asset.url`. */
export const previewUrl = (
  asset: { url: string; storageKey?: string },
  driver?: string
): string => {
  if (driver !== 's3' && asset.storageKey?.startsWith('media/')) {
    return `/${asset.storageKey}`;
  }
  return asset.url;
};

export interface StorageStatus {
  driver: 's3' | 'local';
  ok: boolean;
  detail: string;
  publiclyReachable: boolean;
  reason?: string;
  limits: { maxBytes: number; allowed: string[] };
}

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const res = await authFetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) }
  });
  const text = await res.text();
  let body: any = {};
  if (text) {
    try { body = JSON.parse(text); } catch {
      throw new IntegrationError({ message: `Unexpected server response (HTTP ${res.status}).`, status: res.status });
    }
  }
  if (!res.ok) {
    throw new IntegrationError({ message: body?.error || `Request failed with HTTP ${res.status}`, status: res.status });
  }
  return body as T;
};

export const mediaApi = {
  status: () => request<StorageStatus>('/api/media/status'),

  list: (brandId: string) =>
    request<{ assets: MediaAssetRecord[]; driver: string }>(
      `/api/media?brandId=${encodeURIComponent(brandId)}`
    ),

  /** Stores a data URL and returns the public URL the platforms will fetch. */
  upload: (payload: { brandId: string; dataUrl: string; title?: string; source?: string; tags?: string[]; folder?: string }) =>
    request<{
      success: boolean;
      asset: MediaAssetRecord;
      deduplicated: boolean;
      publiclyReachable: boolean;
      reason?: string;
    }>('/api/media', { method: 'POST', body: JSON.stringify(payload) }),

  importUrl: (payload: { brandId: string; url: string; title?: string }) =>
    request<{ success: boolean; asset: MediaAssetRecord }>(
      '/api/media/import', { method: 'POST', body: JSON.stringify(payload) }
    ),

  update: (id: string, payload: { tags?: string[]; folder?: string }) =>
    request<{ success: boolean; asset: MediaAssetRecord }>(
      `/api/media/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),

  remove: (id: string) =>
    request<{ success: boolean }>(`/api/media/${encodeURIComponent(id)}`, { method: 'DELETE' })
};

/** True for anything a platform cannot fetch — a data URL or a blob handle. */
export const isLocalMedia = (url?: string): boolean =>
  Boolean(url && (url.startsWith('data:') || url.startsWith('blob:')));

/**
 * Guarantees a URL the platforms can fetch.
 *
 * Generated media arrives as a data URL and is uploaded; anything already
 * hosted is returned untouched. Call this immediately after generating, so the
 * asset is publishable from the moment it appears rather than failing later at
 * the point of publish.
 */
export const ensureHostedUrl = async (params: {
  brandId: string;
  url: string;
  title?: string;
  source?: string;
}): Promise<{ url: string; asset?: MediaAssetRecord; warning?: string }> => {
  if (!isLocalMedia(params.url)) return { url: params.url };

  const res = await mediaApi.upload({
    brandId: params.brandId,
    dataUrl: params.url,
    title: params.title,
    source: params.source || 'ai-generated'
  });

  return {
    url: res.asset.url,
    asset: res.asset,
    // Local storage behind localhost is reachable by the browser but not by
    // Meta, so the caller can warn before a publish that is bound to fail.
    warning: res.publiclyReachable ? undefined : res.reason
  };
};

export interface MediaUploadProgress{
  loaded: number;
  total: number;
  percent: number;
}


export async function uploadMediaWithProgress(
  file: File,
  brandId: string,
  onProgress?: (progress: MediaUploadProgress) => void
): Promise<{
  success: boolean;
  asset: MediaAssetRecord;
  deduplicated: boolean;
  publiclyReachable: boolean;
  reason?: string;
}> {
  if (!brandId) {
    throw new Error('Please select a brand.');
  }

  if (!file || file.size === 0) {
    throw new Error('Please select a valid file.');
  }

  // 1. Fetch server upload limits
  const status = await mediaApi.status();

  const { allowed, maxBytes } = status.limits;

  // 2. Validate file size
  if (file.size > maxBytes) {
    throw new Error(
      `File size exceeds the maximum allowed size of ${
        (maxBytes / (1024 * 1024)).toFixed(0)
      } MB.`
    );
  }

  // 3. Validate MIME type. Some browsers leave File.type empty, so fall back
  // to the extension before rejecting the file.
  const mimeType = file.type || mimeFromName(file.name);
  const isAllowed = allowed.some((type) =>
    type.endsWith('/*')
      ? mimeType.startsWith(type.slice(0, -1))
      : mimeType === type
  );

  if (!isAllowed) {
    throw new Error(
      `Unsupported media type: ${mimeType || 'unknown'}. Use JPEG, PNG, WebP, GIF, MP4 or MOV.`
    );
  }

  // 4. Convert File to data URL. Reading is the first half of the progress
  // bar; the POST below reports the second half.
  let dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress?.({
        loaded: event.loaded,
        total: event.total,
        percent: Math.round((event.loaded / event.total) * 40)
      });
    };

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onProgress?.({ loaded: file.size, total: file.size, percent: 40 });
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read media file.'));
      }
    };

    reader.onerror = () =>
      reject(new Error('Unable to read selected media file.'));

    reader.readAsDataURL(file);
  });

  if (mimeType && !dataUrl.startsWith(`data:${mimeType}`)) {
    const comma = dataUrl.indexOf(',');
    if (comma !== -1) dataUrl = `data:${mimeType};base64,${dataUrl.slice(comma + 1)}`;
  }

  // 5. Upload with XMLHttpRequest for progress tracking
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open('POST', '/api/media', true);

    const token = localStorage.getItem('wotsocial_token');

    if (!token) {
      reject(new Error('Authentication required. Please sign in.'));
      return;
    }

    xhr.setRequestHeader(
      'Authorization',
      `Bearer ${token}`
    );

    xhr.setRequestHeader(
      'Content-Type',
      'application/json'
    );

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;

      onProgress?.({
        loaded: event.loaded,
        total: event.total,
        percent: 40 + Math.round((event.loaded / event.total) * 60)
      });
    };

    xhr.onload = () => {
      let response;

      try {
        response = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error('Invalid media server response.'));
        return;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(response);
      } else {
        if (xhr.status === 401) auth.handleUnauthorized();
        reject(
          new Error(
            response?.error ||
            response?.message ||
            `Upload failed (${xhr.status}).`
          )
        );
      }
    };

    xhr.onerror = () =>
      reject(new Error('Network error during media upload.'));

    xhr.onabort = () =>
      reject(new Error('Media upload cancelled.'));

    xhr.ontimeout = () =>
      reject(new Error('Media upload timed out.'));

    xhr.timeout = 5 * 60 * 1000;

    xhr.send(
      JSON.stringify({
        brandId,
        dataUrl,
        title: file.name,
        source: 'upload',
        folder: 'Uploads'
      })
    );
  });
}

const mimeFromName = (name: string): string => {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'mp4') return 'video/mp4';
  if (ext === 'mov') return 'video/quicktime';
  return '';
};

export async function getBrandMediaForPicker(brandId: string) {
  if (!brandId) return [];

  const response = await mediaApi.list(brandId);

  return response.assets.map((asset) => ({
    id: asset.id,
    title: asset.title,
    url: asset.url,
    previewUrl: previewUrl(asset, response.driver),
    type: asset.type,
    brandId: asset.brandId,
    source: asset.source === 'ai-generated' ? 'ai-generated' as const : 'upload' as const,
    createdAt: asset.createdAt
  }));
}