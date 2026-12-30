/**
 * Unified publishing history.
 *
 * The status view has to merge Instagram, video, and scheduled outcomes from
 * the tables that already exist. These tests insert those rows directly so the
 * merge, the error mapping, and tenant isolation can be checked without
 * talking to a live platform.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startHarness, api, createUser, createBrand, Harness, TestUser } from './helpers/harness';

let h: Harness;
let alice: TestUser;
let bob: TestUser;
let aliceBrand: string;
let bobBrand: string;

beforeAll(async () => {
  h = await startHarness();
  alice = await createUser(h, { email: 'history-alice@example.com' });
  bob = await createUser(h, { email: 'history-bob@example.com' });
  aliceBrand = await createBrand(h, alice, 'History Alice');
  bobBrand = await createBrand(h, bob, 'History Bob');
});

afterAll(async () => { await h?.close(); });

beforeEach(() => {
  h.db.prepare('DELETE FROM instagram_publications').run();
  h.db.prepare('DELETE FROM video_publications').run();
  h.db.prepare('DELETE FROM posts').run();
  h.db.prepare("DELETE FROM notifications WHERE type IN ('post.published', 'post.failed')").run();
});

const insertInstagram = (overrides: Record<string, any> = {}) => {
  h.db.prepare(
    `INSERT INTO instagram_publications
      (id, brand_id, media_id, caption, permalink, status, error, created_at, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    overrides.id || 'igpub_1',
    overrides.brand_id || aliceBrand,
    overrides.media_id || 'media_99',
    overrides.caption || 'Instagram caption',
    overrides.permalink || 'https://instagram.com/p/abc',
    overrides.status || 'PUBLISHED',
    overrides.error || null,
    overrides.created_at || '2026-12-30T10:00:00.000Z',
    overrides.published_at || '2026-12-30T10:00:01.000Z'
  );
};

const insertVideo = (overrides: Record<string, any> = {}) => {
  h.db.prepare(
    `INSERT INTO video_publications
      (id, brand_id, platform, title, caption, remote_id, publish_id, permalink, status, error, created_at, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    overrides.id || 'vidpub_1',
    overrides.brand_id || aliceBrand,
    overrides.platform || 'youtube',
    overrides.title || 'Launch video',
    overrides.caption || 'Video caption',
    overrides.remote_id !== undefined ? overrides.remote_id : 'yt_123',
    overrides.publish_id !== undefined ? overrides.publish_id : null,
    overrides.permalink || 'https://youtu.be/yt_123',
    overrides.status || 'PUBLISHED',
    overrides.error || null,
    overrides.created_at || '2026-12-30T11:00:00.000Z',
    overrides.published_at || '2026-12-30T11:00:01.000Z'
  );
};

const insertPost = (overrides: Record<string, any> = {}) => {
  h.db.prepare(
    `INSERT INTO posts
      (id, user_id, brand_id, content, media_url, media_type, scheduled_time, status, platforms, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    overrides.id || 'post_1',
    overrides.user_id || alice.id,
    overrides.brand_id || aliceBrand,
    overrides.content || 'Scheduled caption',
    '',
    'none',
    overrides.scheduled_time || '2026-12-30T09:00:00.000Z',
    overrides.status || 'failed',
    JSON.stringify(overrides.platforms || ['instagram', 'facebook']),
    overrides.created_at || '2026-12-30T08:00:00.000Z',
    overrides.updated_at || '2026-12-30T09:05:00.000Z'
  );
};

const insertNotification = (overrides: Record<string, any> = {}) => {
  h.db.prepare(
    `INSERT INTO notifications
      (id, user_id, brand_id, type, severity, title, message, link, metadata, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    overrides.id || 'notif_1',
    overrides.user_id || alice.id,
    overrides.brand_id || aliceBrand,
    overrides.type || 'post.failed',
    overrides.severity || 'error',
    overrides.title || 'Scheduled post failed to publish',
    overrides.message || 'instagram: No Instagram account is connected for this brand. | facebook: No Facebook Page is linked to this brand.',
    '/schedule',
    JSON.stringify(overrides.metadata || { postId: 'post_1', platforms: [] }),
    overrides.created_at || '2026-12-30T09:05:00.000Z'
  );
};

describe('GET /api/publishing/history', () => {
  it('merges Instagram, video, and scheduled rows into one feed', async () => {
    insertInstagram();
    insertVideo();
    insertPost({ status: 'published', platforms: ['twitter'] });
    insertNotification({
      type: 'post.published',
      severity: 'success',
      title: 'Scheduled post published (twitter)',
      message: 'Scheduled caption',
      metadata: { postId: 'post_1', platforms: ['twitter'] }
    });

    const res = await api(h, `/api/publishing/history?brandId=${aliceBrand}`, { token: alice.token });

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(3);
    expect(res.body.summary).toEqual({ total: 3, published: 3, failed: 0, inProgress: 0 });

    const instagram = res.body.items.find((row: any) => row.source === 'instagram');
    expect(instagram.remoteId).toBe('media_99');
    expect(instagram.permalink).toBe('https://instagram.com/p/abc');
    expect(instagram.status).toBe('PUBLISHED');

    const video = res.body.items.find((row: any) => row.source === 'video');
    expect(video.platform).toBe('youtube');
    expect(video.remoteId).toBe('yt_123');
    expect(video.permalink).toBe('https://youtu.be/yt_123');

    const schedule = res.body.items.find((row: any) => row.source === 'schedule');
    expect(schedule.platform).toBe('twitter');
    expect(schedule.status).toBe('PUBLISHED');
    expect(schedule.caption).toBe('Scheduled caption');
  });

  it('maps scheduled failure text from the publish notification onto each platform row', async () => {
    insertPost();
    insertNotification();

    const res = await api(h, `/api/publishing/history?brandId=${aliceBrand}`, { token: alice.token });

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.summary.failed).toBe(2);

    const instagram = res.body.items.find((row: any) => row.platform === 'instagram');
    const facebook = res.body.items.find((row: any) => row.platform === 'facebook');
    expect(instagram.status).toBe('FAILED');
    expect(instagram.error).toMatch(/No Instagram account is connected/);
    expect(facebook.status).toBe('FAILED');
    expect(facebook.error).toMatch(/No Facebook Page is linked/);
  });

  it('includes Instagram and video errors already stored on those tables', async () => {
    insertInstagram({ status: 'FAILED', error: 'Instagram could not process the media', permalink: null, media_id: null });
    insertVideo({
      platform: 'tiktok',
      status: 'FAILED',
      error: 'TikTok rejected the video',
      remote_id: null,
      publish_id: 'pub_55',
      permalink: null
    });

    const res = await api(h, `/api/publishing/history?brandId=${aliceBrand}`, { token: alice.token });
    const instagram = res.body.items.find((row: any) => row.source === 'instagram');
    const video = res.body.items.find((row: any) => row.source === 'video');

    expect(instagram.error).toBe('Instagram could not process the media');
    expect(video.remoteId).toBe('pub_55');
    expect(video.error).toBe('TikTok rejected the video');
  });

  it('filters by platform and status', async () => {
    insertInstagram();
    insertVideo({ status: 'FAILED', error: 'quota' });

    const res = await api(
      h,
      `/api/publishing/history?brandId=${aliceBrand}&platform=youtube&status=FAILED`,
      { token: alice.token }
    );

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].platform).toBe('youtube');
    expect(res.body.summary.total).toBe(2);
  });

  it('does not leak another tenant brand', async () => {
    insertInstagram();
    const res = await api(h, `/api/publishing/history?brandId=${aliceBrand}`, { token: bob.token });
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/does not exist/i);
  });

  it('keeps each brand feed scoped to that brand', async () => {
    insertInstagram();
    insertVideo({ brand_id: bobBrand, id: 'vidpub_bob' });

    const aliceFeed = await api(h, `/api/publishing/history?brandId=${aliceBrand}`, { token: alice.token });
    const bobFeed = await api(h, `/api/publishing/history?brandId=${bobBrand}`, { token: bob.token });

    expect(aliceFeed.body.items.every((row: any) => row.source === 'instagram')).toBe(true);
    expect(bobFeed.body.items.every((row: any) => row.source === 'video')).toBe(true);
  });
});
