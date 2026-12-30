/**
 * Unified publishing history.
 *
 * Instagram and video already persist remote IDs, permalinks, and errors.
 * Scheduled and Publish Now outcomes live on posts plus the notifications
 * finishPublish writes. This endpoint reads those existing records and
 * normalizes them into one feed. It does not write, and it does not add tables.
 */
import { Router, Request, Response } from 'express';
import { q, ensureStoreReady, parseJson, selectRows } from './store';
import { asyncHandler } from './http';
import { requireOwnedBrand } from './authMiddleware';

const router = Router();

export type PublishingSource = 'instagram' | 'video' | 'schedule';

export interface PublishingHistoryItem {
  id: string;
  source: PublishingSource;
  platform: string;
  title?: string;
  caption?: string;
  remoteId?: string;
  permalink?: string;
  status: string;
  error?: string;
  createdAt: string;
  publishedAt?: string;
}

export interface PublishingHistorySummary {
  total: number;
  published: number;
  failed: number;
  inProgress: number;
}

const PUBLISHED_STATUSES = new Set(['PUBLISHED', 'PUBLISH_COMPLETE', 'SENT_TO_INBOX']);
const FAILED_STATUSES = new Set(['FAILED']);

const upper = (value: unknown): string => String(value || '').trim().toUpperCase() || 'UNKNOWN';

const optional = (value: unknown): string | undefined => {
  const text = String(value ?? '').trim();
  return text ? text : undefined;
};

const platformsOf = (raw: unknown): string[] => {
  try {
    const platforms = typeof raw === 'string' ? JSON.parse(raw || '[]') : (raw || []);
    const list = Array.isArray(platforms)
      ? platforms.map(p => String(p).trim().toLowerCase()).filter(Boolean)
      : [];
    return list.length ? list : ['instagram'];
  } catch {
    return ['instagram'];
  }
};

const scheduleStatus = (status: unknown): string => {
  const value = String(status || '').toLowerCase();
  if (value === 'published') return 'PUBLISHED';
  if (value === 'failed') return 'FAILED';
  if (value === 'publishing') return 'PUBLISHING';
  return upper(status);
};

/** finishPublish joins per-platform failures as "instagram: reason | facebook: reason". */
const errorForPlatform = (message: string, platform: string): string | undefined => {
  if (!message) return undefined;
  const prefix = `${platform}:`;
  const match = message.split(' | ').find(part => part.toLowerCase().startsWith(prefix.toLowerCase()));
  if (match) return optional(match.slice(prefix.length));
  return undefined;
};

const summarize = (items: PublishingHistoryItem[]): PublishingHistorySummary => ({
  total: items.length,
  published: items.filter(item => PUBLISHED_STATUSES.has(item.status)).length,
  failed: items.filter(item => FAILED_STATUSES.has(item.status)).length,
  inProgress: items.filter(item => !PUBLISHED_STATUSES.has(item.status) && !FAILED_STATUSES.has(item.status)).length
});

router.get('/history', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  await ensureStoreReady();

  const [instagramRows, videoRows, postRows, noteRows] = await Promise.all([
    selectRows<any>('instagram_publications', 'brand_id = $1', [brandId], 'ORDER BY created_at DESC LIMIT 100'),
    selectRows<any>('video_publications', 'brand_id = $1', [brandId], 'ORDER BY created_at DESC LIMIT 100'),
    q<any>(
      `SELECT * FROM posts
        WHERE brand_id = $1 AND status IN ('published', 'failed', 'publishing')
        ORDER BY updated_at DESC LIMIT 100`,
      [brandId]
    ),
    q<any>(
      `SELECT * FROM notifications
        WHERE brand_id = $1 AND type IN ('post.published', 'post.failed')
        ORDER BY created_at DESC LIMIT 200`,
      [brandId]
    )
  ]);

  const notesByPost = new Map<string, any>();
  for (const note of noteRows) {
    const metadata = parseJson<Record<string, any> | null>(note.metadata, null);
    const postId = metadata?.postId;
    if (postId && !notesByPost.has(String(postId))) {
      notesByPost.set(String(postId), { ...note, metadata });
    }
  }

  const items: PublishingHistoryItem[] = [];

  for (const row of instagramRows) {
    items.push({
      id: row.id,
      source: 'instagram',
      platform: 'instagram',
      caption: optional(row.caption),
      remoteId: optional(row.media_id),
      permalink: optional(row.permalink),
      status: upper(row.status),
      error: optional(row.error),
      createdAt: row.created_at || '',
      publishedAt: optional(row.published_at)
    });
  }

  for (const row of videoRows) {
    items.push({
      id: row.id,
      source: 'video',
      platform: String(row.platform || 'video').toLowerCase(),
      title: optional(row.title),
      caption: optional(row.caption),
      remoteId: optional(row.remote_id) || optional(row.publish_id),
      permalink: optional(row.permalink),
      status: upper(row.status),
      error: optional(row.error),
      createdAt: row.created_at || '',
      publishedAt: optional(row.published_at)
    });
  }

  for (const post of postRows) {
    const note = notesByPost.get(String(post.id));
    const platforms = platformsOf(post.platforms);
    const succeeded = new Set(
      (Array.isArray(note?.metadata?.platforms) ? note.metadata.platforms : [])
        .map((platform: unknown) => String(platform).toLowerCase())
    );

    for (const platform of platforms) {
      let status = scheduleStatus(post.status);
      let error: string | undefined;

      if (note?.type === 'post.failed' || String(post.status).toLowerCase() === 'failed') {
        error = errorForPlatform(String(note?.message || ''), platform) || optional(note?.message);
        status = 'FAILED';
      } else if (note?.message) {
        error = errorForPlatform(String(note.message), platform);
        if (error) status = 'FAILED';
        else if (succeeded.size && !succeeded.has(platform) && String(post.status).toLowerCase() === 'published') {
          status = 'FAILED';
          error = optional(note.message);
        }
      }

      items.push({
        id: `${post.id}:${platform}`,
        source: 'schedule',
        platform,
        caption: optional(post.content),
        status,
        error,
        createdAt: post.updated_at || post.created_at || '',
        publishedAt: String(post.status).toLowerCase() === 'published' ? optional(post.updated_at) : undefined
      });
    }
  }

  items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const summary = summarize(items);
  const platformFilter = String(req.query.platform || '').trim().toLowerCase();
  const statusFilter = String(req.query.status || '').trim().toUpperCase();

  const filtered = items.filter(item => {
    if (platformFilter && platformFilter !== 'all' && item.platform !== platformFilter) return false;
    if (statusFilter && statusFilter !== 'ALL' && item.status !== statusFilter) return false;
    return true;
  });

  res.json({ items: filtered, summary });
}));

export default router;
