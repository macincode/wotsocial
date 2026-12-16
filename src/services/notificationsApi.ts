import { authFetch } from '../apiClient';

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'error';
export type NotificationStatusFilter = 'all' | 'unread' | 'read';
export type NotificationCategoryFilter = 'all' | 'publishing' | 'governance' | 'leads' | 'video' | 'security';

export interface AppNotification {
  id: string;
  userId: string | null;
  brandId: string | null;
  type: string;
  severity: NotificationSeverity;
  title: string;
  message: string;
  link: string | null;
  metadata: Record<string, any> | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: AppNotification[];
  unreadCount: number;
  total: number;
  hasMore: boolean;
  retentionDays: number;
}

export interface ListNotificationsParams {
  brandId?: string;
  unreadOnly?: boolean;
  status?: NotificationStatusFilter;
  severity?: 'all' | NotificationSeverity;
  category?: NotificationCategoryFilter;
  search?: string;
  days?: number;
  limit?: number;
  offset?: number;
  bypassCache?: boolean;
}

export class NotificationApiError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const CACHE_TTL_MS = 4_000;
const inflightRequests = new Map<string, Promise<NotificationsResponse>>();
const responseCache = new Map<string, { data: NotificationsResponse; expiresAt: number }>();
let sharedRateLimitedUntil = 0;

export const getNotificationRateLimitRemainingSeconds = (): number => {
  const remainingMs = sharedRateLimitedUntil - Date.now();
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
};

export const clearNotificationCache = () => {
  responseCache.clear();
};

const parseJson = async <T>(res: Response): Promise<T> => {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const retryAfter = Number((data as any)?.details?.retryAfterSeconds || res.headers.get('Retry-After') || 0) || undefined;
    if (res.status === 429) {
      sharedRateLimitedUntil = Date.now() + Math.max(retryAfter || 15, 5) * 1000;
    }
    throw new NotificationApiError(
      (data as any)?.error || `Request failed (${res.status})`,
      res.status,
      retryAfter
    );
  }
  return data as T;
};

const buildQuery = (options: ListNotificationsParams): string => {
  const params = new URLSearchParams();
  if (options.brandId) params.set('brandId', options.brandId);
  if (options.unreadOnly) params.set('unreadOnly', 'true');
  if (options.status && options.status !== 'all') params.set('status', options.status);
  if (options.severity && options.severity !== 'all') params.set('severity', options.severity);
  if (options.category && options.category !== 'all') params.set('category', options.category);
  if (options.search && options.search.trim()) params.set('search', options.search.trim());
  if (options.days) params.set('days', String(options.days));
  if (options.limit) params.set('limit', String(options.limit));
  if (options.offset) params.set('offset', String(options.offset));
  return params.toString();
};

export const notificationsApi = {
  async list(options: ListNotificationsParams = {}): Promise<NotificationsResponse> {
    const query = buildQuery(options);
    const cacheKey = query || '__default__';

    if (!options.bypassCache) {
      const cached = responseCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.data;
      }
    }

    const remaining = getNotificationRateLimitRemainingSeconds();
    if (remaining > 0 && !options.bypassCache) {
      throw new NotificationApiError(
        `Too many requests. Try again in ${remaining} second${remaining === 1 ? '' : 's'}.`,
        429,
        remaining
      );
    }

    const inflight = inflightRequests.get(cacheKey);
    if (inflight) return inflight;

    const request = authFetch(`/api/notifications${query ? `?${query}` : ''}`)
      .then(res => parseJson<NotificationsResponse>(res))
      .then(data => {
        sharedRateLimitedUntil = 0;
        responseCache.set(cacheKey, { data, expiresAt: Date.now() + CACHE_TTL_MS });
        return data;
      })
      .finally(() => {
        inflightRequests.delete(cacheKey);
      });

    inflightRequests.set(cacheKey, request);
    return request;
  },

  async markRead(id: string): Promise<{ success: boolean; notification: AppNotification }> {
    clearNotificationCache();
    const res = await authFetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST'
    });
    const body = await parseJson<{ success: boolean; notification: AppNotification }>(res);
    window.dispatchEvent(new CustomEvent('notificationsUpdated'));
    return body;
  },

  async markAllRead(brandId?: string): Promise<{ success: boolean; updated: number }> {
    clearNotificationCache();
    const res = await authFetch('/api/notifications/read-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(brandId ? { brandId } : {})
    });
    const body = await parseJson<{ success: boolean; updated: number }>(res);
    window.dispatchEvent(new CustomEvent('notificationsUpdated'));
    return body;
  }
};
