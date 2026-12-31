/**
 * Saved Trends Vault persistence.
 *
 * Trends used to live only in localStorage, so they were lost with site data
 * and never scoped to a brand on the server.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startHarness, api, createUser, createBrand, Harness, TestUser } from './helpers/harness';

let h: Harness;
let user: TestUser;
let brandId: string;

beforeAll(async () => {
  h = await startHarness();
  user = await createUser(h, { email: 'trends@example.com' });
  brandId = await createBrand(h, user, 'Trends Co');
});

afterAll(async () => { await h?.close(); });

describe('saved trends CRUD', () => {
  it('saves, lists, updates, and deletes a trend for the brand', async () => {
    const created = await api(h, '/api/trends', {
      method: 'POST', token: user.token,
      body: {
        brandId,
        title: 'Short-form hooks',
        description: 'Open with a question in the first two seconds.',
        type: 'trend',
        category: 'Growth'
      }
    });

    expect(created.status).toBe(200);
    expect(created.body.trend.title).toBe('Short-form hooks');
    expect(created.body.trend.brandId).toBe(brandId);
    expect(created.body.duplicate).toBe(false);

    const listed = await api(h, `/api/trends?brandId=${brandId}`, { token: user.token });
    expect(listed.status).toBe(200);
    expect(listed.body.trends.some((t: any) => t.id === created.body.trend.id)).toBe(true);

    const patched = await api(h, `/api/trends/${created.body.trend.id}`, {
      method: 'PATCH', token: user.token,
      body: { title: 'Short-form hooks updated', type: 'topic' }
    });
    expect(patched.status).toBe(200);
    expect(patched.body.trend.title).toBe('Short-form hooks updated');
    expect(patched.body.trend.type).toBe('topic');

    const removed = await api(h, `/api/trends/${created.body.trend.id}`, {
      method: 'DELETE', token: user.token
    });
    expect(removed.status).toBe(200);

    const afterDelete = await api(h, `/api/trends?brandId=${brandId}`, { token: user.token });
    expect(afterDelete.body.trends.some((t: any) => t.id === created.body.trend.id)).toBe(false);
  });

  it('returns the existing row when the same title is saved twice', async () => {
    const first = await api(h, '/api/trends', {
      method: 'POST', token: user.token,
      body: { brandId, title: 'Holiday reel', description: 'Seasonal offer.', type: 'holiday' }
    });
    const second = await api(h, '/api/trends', {
      method: 'POST', token: user.token,
      body: { brandId, title: 'holiday reel', description: 'Seasonal offer again.', type: 'holiday' }
    });

    expect(second.status).toBe(200);
    expect(second.body.duplicate).toBe(true);
    expect(second.body.trend.id).toBe(first.body.trend.id);
  });

  it('rejects an unknown trend type', async () => {
    const res = await api(h, '/api/trends', {
      method: 'POST', token: user.token,
      body: { brandId, title: 'Bad type', description: 'Nope', type: 'meme' }
    });
    expect(res.status).toBe(400);
  });
});
