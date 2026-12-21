/**
 * In-app notifications.
 *
 * Persists user- and brand-scoped events so asynchronous work (cron publishing,
 * video renders, incoming leads/messages, approval decisions, spend warnings)
 * surfaces in the web app's notification bell without blocking the originating
 * operation.
 */
import { q, ensureStoreReady, timestamp, stringifyJson, parseJson } from './store';
import { randomId } from './crypto';
import { logger } from './logging';
import { SessionUser } from './sessions';

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'error';

export interface NotificationInput {
  userId?: string | null;
  brandId?: string | null;
  type: string;
  severity?: NotificationSeverity;
  title: string;
  message: string;
  link?: string | null;
  dedupeKey?: string | null;
  metadata?: Record<string, any> | null;
}

export interface NotificationRecord {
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

const toRecord = (row: any): NotificationRecord => ({
  id: row.id,
  userId: row.user_id || null,
  brandId: row.brand_id || null,
  type: row.type,
  severity: (row.severity || 'info') as NotificationSeverity,
  title: row.title,
  message: row.message,
  link: row.link || null,
  metadata: row.metadata ? parseJson<Record<string, any> | null>(row.metadata, null) : null,
  read: Boolean(row.read_at),
  readAt: row.read_at || null,
  createdAt: row.created_at
});

/**
 * Inserts a notification. Never throws — callers emit notifications as a side
 * effect and must not fail a publish, webhook, or login flow if storing one
 * fails.
 */
export const createNotification = async (input: NotificationInput): Promise<NotificationRecord | null> => {
  try {
    await ensureStoreReady();

    let resolvedUserId = input.userId || null;
    if (!resolvedUserId && input.brandId) {
      const brandRows = await q<any>('SELECT user_id FROM brands WHERE id = $1 LIMIT 1', [input.brandId]);
      resolvedUserId = brandRows[0]?.user_id || null;
    }

    if (input.dedupeKey) {
      const existing = await q<any>(
        `SELECT id FROM notifications WHERE dedupe_key = $1 AND read_at IS NULL LIMIT 1`,
        [input.dedupeKey]
      );
      if (existing.length) return null;
    }

    const id = randomId('notif');
    const createdAt = timestamp();
    const severity: NotificationSeverity = input.severity || 'info';

    await q(
      `INSERT INTO notifications
       (id, user_id, brand_id, type, severity, title, message, link, dedupe_key, metadata, read_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL,$11)`,
      [
        id,
        resolvedUserId,
        input.brandId || null,
        input.type,
        severity,
        input.title.slice(0, 180),
        input.message.slice(0, 600),
        input.link || null,
        input.dedupeKey || null,
        input.metadata ? stringifyJson(input.metadata) : null,
        createdAt
      ]
    );

    return {
      id,
      userId: resolvedUserId,
      brandId: input.brandId || null,
      type: input.type,
      severity,
      title: input.title.slice(0, 180),
      message: input.message.slice(0, 600),
      link: input.link || null,
      metadata: input.metadata || null,
      read: false,
      readAt: null,
      createdAt
    };
  } catch (err: any) {
    logger.warn('notification insert skipped', { type: input.type, detail: err?.message || String(err) });
    return null;
  }
};

/**
 * Notifies users eligible to approve a post under the brand's policy, excluding
 * the requester (who cannot approve their own submission).
 */
export const notifyApprovers = async (params: {
  brandId: string;
  approverRole: string;
  excludeUserId?: string | null;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, any>;
}): Promise<void> => {
  try {
    await ensureStoreReady();
    const recipients = new Set<string>();

    if (params.approverRole === 'any') {
      const brandRows = await q<any>('SELECT user_id FROM brands WHERE id = $1 LIMIT 1', [params.brandId]);
      if (brandRows[0]?.user_id) recipients.add(brandRows[0].user_id);
      const admins = await q<any>(`SELECT id FROM users WHERE role = 'admin'`, []);
      for (const a of admins) recipients.add(a.id);
    } else {
      const roleUsers = await q<any>('SELECT id FROM users WHERE role = $1', [params.approverRole]);
      for (const u of roleUsers) recipients.add(u.id);
      if (recipients.size === 0) {
        const brandRows = await q<any>('SELECT user_id FROM brands WHERE id = $1 LIMIT 1', [params.brandId]);
        if (brandRows[0]?.user_id) recipients.add(brandRows[0].user_id);
      }
    }

    if (params.excludeUserId) {
      recipients.delete(params.excludeUserId);
    }

    for (const uid of recipients) {
      await createNotification({
        userId: uid,
        brandId: params.brandId,
        type: 'approval.requested',
        severity: 'warning',
        title: params.title,
        message: params.message,
        link: params.link || '/governance',
        metadata: params.metadata || null
      });
    }
  } catch (err: any) {
    logger.warn('notifyApprovers failed', { brandId: params.brandId, detail: err?.message || String(err) });
  }
};

const visibilityScope = (
  user: SessionUser,
  brandId?: string,
  startIndex = 1
): { clause: string; params: any[] } => {
  const p1 = `$${startIndex}`;
  const p2 = `$${startIndex + 1}`;
  if (brandId) {
    // Caller must have already verified ownership with assertOwnsBrand.
    if (user.role === 'admin') {
      return {
        clause: `brand_id = ${p1}`,
        params: [brandId]
      };
    }
    return {
      clause: `brand_id = ${p1} AND (user_id = ${p2} OR user_id IS NULL)`,
      params: [brandId, user.id]
    };
  }

  if (user.role === 'admin') {
    return {
      clause: `(user_id = ${p1} OR user_id IS NULL OR brand_id IS NOT NULL)`,
      params: [user.id]
    };
  }

  return {
    clause: `(user_id = ${p1} OR (user_id IS NULL AND brand_id IN (SELECT id FROM brands WHERE user_id = ${p2})))`,
    params: [user.id, user.id]
  };
};

export type NotificationCategory = 'publishing' | 'governance' | 'leads' | 'video' | 'security';

export interface ListNotificationsOptions {
  brandId?: string;
  unreadOnly?: boolean;
  status?: 'all' | 'unread' | 'read';
  severity?: 'all' | NotificationSeverity;
  category?: 'all' | NotificationCategory;
  search?: string;
  days?: number;
  limit?: number;
  offset?: number;
}

const MAX_RETENTION_DAYS = 90;

const daysAgoIso = (days: number): string =>
  new Date(Date.now() - days * 86_400_000).toISOString();

const CATEGORY_PREDICATES: Record<NotificationCategory, string> = {
  publishing: `(type LIKE 'post.%' OR type LIKE 'instagram.%' OR type = 'video.published' OR type LIKE 'blog.%' OR type = 'whatsapp.broadcast')`,
  governance: `(type LIKE 'approval.%' OR type LIKE 'spend.%')`,
  leads: `(type LIKE 'lead.%' OR type = 'whatsapp.reply' OR type = 'whatsapp.failed')`,
  video: `(type = 'video.completed' OR type = 'video.failed')`,
  security: `(type LIKE 'auth.%')`
};

export const listNotifications = async (
  user: SessionUser,
  options: ListNotificationsOptions = {}
): Promise<{
  notifications: NotificationRecord[];
  unreadCount: number;
  total: number;
  hasMore: boolean;
  retentionDays: number;
}> => {
  await ensureStoreReady();
  const limit = Math.min(Math.max(Number(options.limit) || 30, 1), 200);
  const offset = Math.max(Number(options.offset) || 0, 0);
  const days = Math.min(Math.max(Number(options.days) || MAX_RETENTION_DAYS, 1), MAX_RETENTION_DAYS);
  const cutoffIso = daysAgoIso(days);
  const retentionCutoffIso = daysAgoIso(MAX_RETENTION_DAYS);

  const scope = visibilityScope(user, options.brandId, 1);
  const conditions: string[] = [scope.clause];
  const params: any[] = [...scope.params];

  const pushCondition = (buildClause: (startIdx: number) => string, values: any[]) => {
    conditions.push(buildClause(params.length + 1));
    params.push(...values);
  };

  pushCondition(idx => `created_at >= $${idx}`, [cutoffIso]);

  const effectiveStatus = options.unreadOnly ? 'unread' : (options.status || 'all');
  if (effectiveStatus === 'unread') {
    conditions.push('read_at IS NULL');
  } else if (effectiveStatus === 'read') {
    conditions.push('read_at IS NOT NULL');
  }

  if (options.severity && options.severity !== 'all' && ['info', 'success', 'warning', 'error'].includes(options.severity)) {
    pushCondition(idx => `severity = $${idx}`, [options.severity]);
  }

  if (options.category && options.category !== 'all' && options.category in CATEGORY_PREDICATES) {
    conditions.push(CATEGORY_PREDICATES[options.category]);
  }

  const search = (options.search || '').trim().toLowerCase();
  if (search) {
    const pattern = `%${search}%`;
    pushCondition(
      idx => `(LOWER(title) LIKE $${idx} OR LOWER(message) LIKE $${idx + 1} OR LOWER(type) LIKE $${idx + 2})`,
      [pattern, pattern, pattern]
    );
  }

  const whereClause = conditions.join(' AND ');
  const limitIdx = params.length + 1;
  const offsetIdx = params.length + 2;

  const unreadScope = visibilityScope(user, options.brandId, 1);
  const unreadCutoffIdx = unreadScope.params.length + 1;

  const [rows, totalRows, unreadRows] = await Promise.all([
    q<any>(
      `SELECT * FROM notifications
        WHERE ${whereClause}
        ORDER BY created_at DESC, id DESC
        LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...params, limit, offset]
    ),
    q<any>(
      `SELECT COUNT(*) AS count FROM notifications WHERE ${whereClause}`,
      params
    ),
    q<any>(
      `SELECT COUNT(*) AS count FROM notifications
        WHERE (${unreadScope.clause}) AND created_at >= $${unreadCutoffIdx} AND read_at IS NULL`,
      [...unreadScope.params, retentionCutoffIso]
    )
  ]);

  const total = Number(totalRows[0]?.count || 0);
  return {
    notifications: rows.map(toRecord),
    unreadCount: Number(unreadRows[0]?.count || 0),
    total,
    hasMore: offset + rows.length < total,
    retentionDays: MAX_RETENTION_DAYS
  };
};

/** Removes notifications older than the 90-day retention window. */
export const pruneOldNotifications = async (retentionDays = MAX_RETENTION_DAYS): Promise<void> => {
  await ensureStoreReady();
  try {
    await q(`DELETE FROM notifications WHERE created_at < $1`, [daysAgoIso(retentionDays)]);
  } catch (err: any) {
    logger.warn('notification prune skipped', { detail: err?.message || String(err) });
  }
};

export const markNotificationRead = async (user: SessionUser, id: string): Promise<NotificationRecord | null> => {
  await ensureStoreReady();
  const scope = visibilityScope(user);
  const idIdx = scope.params.length + 1;

  const existing = await q<any>(
    `SELECT * FROM notifications WHERE (${scope.clause}) AND id = $${idIdx} LIMIT 1`,
    [...scope.params, id]
  );
  if (!existing.length) return null;

  const row = existing[0];
  if (!row.read_at) {
    const now = timestamp();
    await q(`UPDATE notifications SET read_at = $1 WHERE id = $2`, [now, id]);
    row.read_at = now;
  }
  return toRecord(row);
};

export const markAllNotificationsRead = async (user: SessionUser, brandId?: string): Promise<number> => {
  await ensureStoreReady();
  const countScope = visibilityScope(user, brandId, 1);
  const countRows = await q<any>(
    `SELECT COUNT(*) AS count FROM notifications WHERE (${countScope.clause}) AND read_at IS NULL`,
    countScope.params
  );
  const count = Number(countRows[0]?.count || 0);
  if (!count) return 0;

  const now = timestamp();
  const updateScope = visibilityScope(user, brandId, 2);
  await q(
    `UPDATE notifications SET read_at = $1 WHERE (${updateScope.clause}) AND read_at IS NULL`,
    [now, ...updateScope.params]
  );
  return count;
};
