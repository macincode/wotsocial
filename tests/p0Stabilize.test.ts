import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { hostnameOf } from '../src/lib/url';
import { startHarness, api, createUser, createBrand, Harness, TestUser } from './helpers/harness';

describe('safe hostname helper', () => {
  it('reads a normal https URL', () => {
    expect(hostnameOf('https://example.com/path')).toBe('example.com');
  });

  it('does not throw when the scheme is missing', () => {
    expect(hostnameOf('example.com/about')).toBe('example.com');
  });

  it('falls back to the original text when the value is not a URL', () => {
    expect(hostnameOf('not a url')).toBe('not a url');
  });
});

describe('remaining P0 server wiring', () => {
  let h: Harness;
  let user: TestUser;
  let brandId: string;

  beforeAll(async () => {
    h = await startHarness();
    user = await createUser(h, { email: 'p0@example.com', role: 'admin' });
    brandId = await createBrand(h, user, 'P0 Co');
  });

  afterAll(async () => { await h?.close(); });

  it('serves the real API from the same app Vercel mounts', async () => {
    const health = await fetch(`${h.baseUrl}/api/health`);
    expect(health.status).toBe(200);
    const body = await health.json();
    expect(body.status === 'ok' || body.status === 'degraded').toBe(true);

    const vercel = await import('../api/index');
    expect(typeof vercel.default).toBe('function');
  });

  it('stores a Twitter token in the vault and returns only a mask', async () => {
    const saved = await api(h, '/api/social/connections', {
      method: 'POST',
      token: user.token,
      body: { brandId, platform: 'twitter', accessToken: 'twitter-secret-token-value' }
    });
    expect(saved.status).toBe(200);
    expect(saved.body.connection.hasToken).toBe(true);
    expect(saved.body.connection.tokenPreview).toBeTruthy();
    expect(JSON.stringify(saved.body)).not.toContain('twitter-secret-token-value');

    const listed = await api(h, `/api/social/connections?brandId=${brandId}`, { token: user.token });
    const twitter = listed.body.connections.find((row: any) => row.platform === 'twitter');
    expect(twitter.connected).toBe(true);
    expect(twitter.connection.tokenPreview).toBeTruthy();
    expect(JSON.stringify(listed.body)).not.toContain('twitter-secret-token-value');
  });

  it('blocks Publish Now when the brand requires approval', async () => {
    await api(h, '/api/governance/policy', {
      method: 'PUT', token: user.token, body: { brandId, requireApproval: true }
    });
    const created = await api(h, '/api/posts', {
      method: 'POST', token: user.token,
      body: {
        brandId, content: 'Needs review', status: 'suggested',
        platforms: ['instagram'], mediaUrl: 'https://cdn.example.com/a.jpg', mediaType: 'image'
      }
    });

    const published = await api(h, `/api/posts/${created.body.id}/publish`, {
      method: 'POST', token: user.token
    });
    expect(published.status).toBe(403);
    expect(published.body.error).toMatch(/approval/i);
  });

  it('publishes immediately through the server publisher', async () => {
    await api(h, '/api/governance/policy', {
      method: 'PUT', token: user.token, body: { brandId, requireApproval: false }
    });
    await api(h, '/api/instagram/connect', {
      method: 'POST', token: user.token, body: { brandId, accessToken: 'GOOD_TOKEN' }
    });
    h.graphCalls.length = 0;

    const created = await api(h, '/api/posts', {
      method: 'POST', token: user.token,
      body: {
        brandId, content: 'Publish now', status: 'scheduled',
        platforms: ['instagram'], mediaUrl: 'https://cdn.example.com/now.jpg', mediaType: 'image'
      }
    });

    const published = await api(h, `/api/posts/${created.body.id}/publish`, {
      method: 'POST', token: user.token
    });
    expect(published.status).toBe(200);
    expect(published.body.status).toBe('published');
    expect(h.graphCalls.some(c => c.path === 'ig_1/media_publish')).toBe(true);
  });
});
