/**
 * In-app notifications and triggers across modules.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startHarness, api, createUser, createBrand, Harness, TestUser } from './helpers/harness';
import { createNotification, pruneOldNotifications } from '../src/server/notifications';

let h: Harness;
let alice: TestUser;
let bob: TestUser;
let reviewer: TestUser;
let aliceBrandId: string;
let bobBrandId: string;

beforeAll(async () => {
  h = await startHarness();
  alice = await createUser(h, { email: 'alice@example.com', role: 'user' });
  bob = await createUser(h, { email: 'bob@example.com', role: 'user' });
  reviewer = await createUser(h, { email: 'reviewer@example.com', role: 'admin' });
  aliceBrandId = await createBrand(h, alice, 'Alice Brand');
  bobBrandId = await createBrand(h, bob, 'Bob Brand');
});

afterAll(async () => { await h?.close(); });

beforeEach(() => {
  h.db.prepare('DELETE FROM notifications').run();
  h.db.prepare('DELETE FROM posts').run();
  h.db.prepare('DELETE FROM approvals').run();
  h.db.prepare('DELETE FROM spend_events').run();
  h.db.prepare('DELETE FROM brand_policies').run();
});

describe('notifications API and tenancy', () => {
  it('rejects unauthenticated requests', async () => {
    const res = await api(h, '/api/notifications');
    expect(res.status).toBe(401);
  });

  it('returns 404 JSON for unknown /api routes', async () => {
    const res = await api(h, '/api/does-not-exist', { token: alice.token });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('API endpoint not found.');
  });

  it('scopes notifications to the owning user and supports mark-read & mark-all-read', async () => {
    const n1 = await createNotification({
      brandId: aliceBrandId,
      type: 'post.published',
      severity: 'success',
      title: 'Post published',
      message: 'Published to Instagram',
      link: '/schedule'
    });
    const n2 = await createNotification({
      brandId: aliceBrandId,
      type: 'lead.captured',
      severity: 'info',
      title: 'Lead captured',
      message: 'New lead arrived',
      link: '/leads'
    });
    const bobNotif = await createNotification({
      brandId: bobBrandId,
      type: 'post.failed',
      severity: 'error',
      title: 'Bob post failed',
      message: 'Missing media',
      link: '/schedule'
    });

    expect(n1).toBeTruthy();
    expect(n2).toBeTruthy();
    expect(bobNotif).toBeTruthy();

    // Alice sees only her 2 notifications.
    const aliceRes = await api(h, '/api/notifications', { token: alice.token });
    expect(aliceRes.status).toBe(200);
    expect(aliceRes.body.unreadCount).toBe(2);
    const ids = aliceRes.body.notifications.map((n: any) => n.id);
    expect(ids).toHaveLength(2);
    expect(ids).toContain(n1!.id);
    expect(ids).toContain(n2!.id);
    expect(ids).not.toContain(bobNotif!.id);

    // Bob cannot mark Alice's notification read.
    const steal = await api(h, `/api/notifications/${n1!.id}/read`, {
      method: 'POST', token: bob.token
    });
    expect(steal.status).toBe(404);

    // Alice marks one read.
    const readOne = await api(h, `/api/notifications/${n1!.id}/read`, {
      method: 'POST', token: alice.token
    });
    expect(readOne.status).toBe(200);
    expect(readOne.body.notification.read).toBe(true);

    const unreadOnly = await api(h, '/api/notifications?unreadOnly=true', { token: alice.token });
    expect(unreadOnly.body.unreadCount).toBe(1);
    expect(unreadOnly.body.notifications).toHaveLength(1);
    expect(unreadOnly.body.notifications[0].id).toBe(n2!.id);

    // Alice marks remaining read.
    const readAll = await api(h, '/api/notifications/read-all', {
      method: 'POST', token: alice.token, body: {}
    });
    expect(readAll.status).toBe(200);
    expect(readAll.body.updated).toBe(1);

    const afterAll = await api(h, '/api/notifications', { token: alice.token });
    expect(afterAll.body.unreadCount).toBe(0);
  });

  it('deduplicates notifications sharing an unread dedupeKey', async () => {
    const first = await createNotification({
      brandId: aliceBrandId,
      type: 'spend.warning',
      severity: 'warning',
      title: 'Approaching spend cap',
      message: '80% used',
      dedupeKey: `spend:${aliceBrandId}:approaching:2026-12-16`
    });
    const second = await createNotification({
      brandId: aliceBrandId,
      type: 'spend.warning',
      severity: 'warning',
      title: 'Approaching spend cap',
      message: '80% used',
      dedupeKey: `spend:${aliceBrandId}:approaching:2026-12-16`
    });

    expect(first).toBeTruthy();
    expect(second).toBeNull();

    const res = await api(h, '/api/notifications', { token: alice.token });
    expect(res.body.notifications).toHaveLength(1);
  });

  it('supports 90-day retention, search, category/severity/status filters, and pagination', async () => {
    const nPub = await createNotification({
      brandId: aliceBrandId,
      type: 'post.published',
      severity: 'success',
      title: 'Instagram launch live',
      message: 'Published carousel to Instagram',
      link: '/schedule'
    });
    const nSpend = await createNotification({
      brandId: aliceBrandId,
      type: 'spend.warning',
      severity: 'warning',
      title: 'Approaching daily spend cap',
      message: '85% of budget used',
      link: '/governance'
    });
    const nVideo = await createNotification({
      brandId: aliceBrandId,
      type: 'video.completed',
      severity: 'info',
      title: 'Seedance render complete',
      message: 'Promo reel ready in Media Vault',
      link: '/video-studio'
    });

    // Age nVideo to 20 days ago, and insert an expired 95-day-old notification directly.
    const twentyDaysAgo = new Date(Date.now() - 20 * 86_400_000).toISOString();
    const ninetyFiveDaysAgo = new Date(Date.now() - 95 * 86_400_000).toISOString();
    h.db.prepare('UPDATE notifications SET created_at = ? WHERE id = ?').run(twentyDaysAgo, nVideo!.id);
    h.db.prepare(
      `INSERT INTO notifications (id, user_id, brand_id, type, severity, title, message, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run('notif_expired_95d', alice.id, aliceBrandId, 'post.published', 'success', 'Old post', '95 days old', ninetyFiveDaysAgo);

    // Mark nPub as read.
    await api(h, `/api/notifications/${nPub!.id}/read`, { method: 'POST', token: alice.token });

    // Default 90-day window excludes the 95-day-old item.
    const all90 = await api(h, '/api/notifications?days=90', { token: alice.token });
    expect(all90.status).toBe(200);
    expect(all90.body.retentionDays).toBe(90);
    expect(all90.body.total).toBe(3);
    expect(all90.body.unreadCount).toBe(2);
    expect(all90.body.notifications.some((n: any) => n.id === 'notif_expired_95d')).toBe(false);

    // 7-day window excludes the 20-day-old video notification.
    const last7 = await api(h, '/api/notifications?days=7', { token: alice.token });
    expect(last7.body.total).toBe(2);
    expect(last7.body.notifications.some((n: any) => n.id === nVideo!.id)).toBe(false);

    // Filter by status=read.
    const readOnly = await api(h, '/api/notifications?status=read', { token: alice.token });
    expect(readOnly.body.total).toBe(1);
    expect(readOnly.body.notifications[0].id).toBe(nPub!.id);

    // Filter by severity=warning & category=governance.
    const govWarn = await api(h, '/api/notifications?severity=warning&category=governance', { token: alice.token });
    expect(govWarn.body.total).toBe(1);
    expect(govWarn.body.notifications[0].id).toBe(nSpend!.id);

    // Search across title/message.
    const searchRes = await api(h, '/api/notifications?search=seedance', { token: alice.token });
    expect(searchRes.body.total).toBe(1);
    expect(searchRes.body.notifications[0].id).toBe(nVideo!.id);

    // Pagination: limit=2 & offset=2.
    const page1 = await api(h, '/api/notifications?limit=2&offset=0', { token: alice.token });
    expect(page1.body.notifications).toHaveLength(2);
    expect(page1.body.hasMore).toBe(true);
    const page2 = await api(h, '/api/notifications?limit=2&offset=2', { token: alice.token });
    expect(page2.body.notifications).toHaveLength(1);
    expect(page2.body.hasMore).toBe(false);

    // pruneOldNotifications removes rows older than 90 days.
    await pruneOldNotifications(90);
    const expiredRow = h.db.prepare('SELECT id FROM notifications WHERE id = ?').get('notif_expired_95d');
    expect(expiredRow).toBeUndefined();
  });
});

describe('module triggers', () => {
  it('notifies approvers on approval request and notifies requester on decision', async () => {
    await api(h, '/api/governance/policy', {
      method: 'PUT', token: reviewer.token,
      body: { brandId: aliceBrandId, requireApproval: true, approverRole: 'admin' }
    });

    const postRes = await api(h, '/api/posts', {
      method: 'POST', token: alice.token,
      body: {
        brandId: aliceBrandId,
        content: 'Launch announcement',
        status: 'draft',
        platforms: ['instagram'],
        mediaUrl: 'https://cdn.example.com/a.jpg',
        mediaType: 'image'
      }
    });
    const postId = postRes.body.id as string;

    const reqApproval = await api(h, '/api/governance/approvals', {
      method: 'POST', token: alice.token,
      body: { postId, brandId: aliceBrandId }
    });
    expect(reqApproval.status).toBe(200);

    // Reviewer receives approval.requested notification.
    const reviewerNotifs = await api(h, '/api/notifications', { token: reviewer.token });
    expect(reviewerNotifs.body.notifications.some((n: any) => n.type === 'approval.requested')).toBe(true);

    // Reviewer approves; Alice receives approval.decided notification.
    const decideRes = await api(h, `/api/governance/approvals/${postId}/decide`, {
      method: 'POST', token: reviewer.token,
      body: { approve: true, comment: 'Looks great' }
    });
    expect(decideRes.status).toBe(200);

    const aliceNotifs = await api(h, '/api/notifications', { token: alice.token });
    const decided = aliceNotifs.body.notifications.find((n: any) => n.type === 'approval.decided');
    expect(decided).toBeTruthy();
    expect(decided.severity).toBe('success');
    expect(decided.message).toContain('Looks great');
  });

  it('notifies brand owner when scheduled post publishes via cron', async () => {
    const postRes = await api(h, '/api/posts', {
      method: 'POST', token: alice.token,
      body: {
        brandId: aliceBrandId,
        content: 'Scheduled IG post',
        status: 'scheduled',
        scheduledTime: '2020-01-01T00:00:00.000Z',
        platforms: ['instagram'],
        mediaUrl: 'https://cdn.example.com/a.jpg',
        mediaType: 'image'
      }
    });
    expect(postRes.status).toBe(200);

    // Connect Instagram so cron publishing succeeds against the Graph stub.
    await api(h, '/api/instagram/connect', {
      method: 'POST', token: alice.token,
      body: { brandId: aliceBrandId, accessToken: 'IG_TOKEN', igUserId: 'ig_1' }
    });

    const cronRes = await fetch(`${h.baseUrl}/api/cron`);
    expect(cronRes.status).toBe(200);

    const aliceNotifs = await api(h, '/api/notifications', { token: alice.token });
    const pubNotif = aliceNotifs.body.notifications.find((n: any) => n.type === 'post.published');
    expect(pubNotif).toBeTruthy();
    expect(pubNotif.severity).toBe('success');
    expect(pubNotif.link).toBe('/schedule');
  });
});
