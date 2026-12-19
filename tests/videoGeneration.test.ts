/**
 * Video generation.
 *
 * The previous implementation ran in the browser with the customer's API key
 * in localStorage, calling `api.seedance.ai` and `api.openart.ai` — neither of
 * which has a DNS record. These tests hold the replacement to the standard the
 * rest of the integrations meet: the key is kept server-side and never handed
 * back, the render is tracked to completion, the finished video is pulled into
 * our own store rather than left on an expiring provider link, and one brand
 * cannot see or drive another's renders.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startHarness, api, createUser, createBrand, Harness, TestUser } from './helpers/harness';

let h: Harness;
let user: TestUser;
let brandId: string;

const FAL_KEY = 'falid-123:falsecret-abcdef';
const HEYGEN_KEY = 'heygen-key-abcdef';

/** Drives a job to a terminal state the way the UI's polling does. */
const settle = async (token: string, brand: string, jobId: string, maxPolls = 12) => {
  let job: any = null;
  for (let i = 0; i < maxPolls; i++) {
    const res = await api(h, `/api/video-gen/jobs/${jobId}?brandId=${brand}`, { token });
    job = res.body.job;
    if (job.state === 'completed' || job.state === 'failed') return job;
  }
  return job;
};

const connect = async (provider: string, apiKey: string, token = user.token, brand = brandId) =>
  api(h, `/api/video-gen/${provider}/connect`, {
    method: 'POST', token, body: { brandId: brand, apiKey }
  });

const generate = (body: Record<string, any>, token = user.token) =>
  api(h, '/api/video-gen/generate', { method: 'POST', token, body: { brandId, ...body } });

beforeAll(async () => {
  h = await startHarness();
  user = await createUser(h, { email: 'director@example.com' });
  brandId = await createBrand(h, user, 'Reel Co');
});

afterAll(async () => { await h?.close(); });

/* ------------------------------------------------------------------ */

describe('provider catalogue', () => {
  it('lists the providers that actually have an API', async () => {
    const res = await api(h, `/api/video-gen/providers?brandId=${brandId}`, { token: user.token });
    expect(res.status).toBe(200);

    const ids = res.body.providers.map((p: any) => p.id).sort();
    expect(ids).toEqual(['heygen', 'seedance']);
  });

  it('does not offer OpenArt, which has no generation API', async () => {
    const res = await api(h, `/api/video-gen/providers?brandId=${brandId}`, { token: user.token });
    const ids = res.body.providers.map((p: any) => p.id);

    // Listing it would put a dead option in front of a customer. OpenArt sells
    // a web app, an OAuth MCP server and a CLI — there is no key to paste.
    expect(ids).not.toContain('openart');
  });

  it('refuses a provider it does not have', async () => {
    const res = await api(h, '/api/video-gen/openart/connect', {
      method: 'POST', token: user.token, body: { brandId, apiKey: 'anything' }
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('openart');
  });

  it('says what each provider makes, so the choice is informed', async () => {
    const res = await api(h, `/api/video-gen/providers?brandId=${brandId}`, { token: user.token });
    const heygen = res.body.providers.find((p: any) => p.id === 'heygen');
    const seedance = res.body.providers.find((p: any) => p.id === 'seedance');

    // These make different things, and a customer picking blind gets a talking
    // head when they wanted b-roll.
    expect(heygen.description.toLowerCase()).toContain('avatar');
    expect(seedance.description.toLowerCase()).toContain('scene');
    // Seedance is not sold direct, so the key being a fal one must be said.
    expect(seedance.credentialHint.toLowerCase()).toContain('fal');
  });
});

describe('connections', () => {
  it('stores a verified key and never returns it', async () => {
    const res = await connect('heygen', HEYGEN_KEY);
    expect(res.status).toBe(200);

    const body = JSON.stringify(res.body);
    expect(body).not.toContain(HEYGEN_KEY);
    expect(res.body.connection.hasToken).toBe(true);
  });

  it('keeps the key out of the providers listing too', async () => {
    await connect('heygen', HEYGEN_KEY);
    const res = await api(h, `/api/video-gen/providers?brandId=${brandId}`, { token: user.token });
    expect(JSON.stringify(res.body)).not.toContain(HEYGEN_KEY);
  });

  it('encrypts the key at rest', async () => {
    await connect('heygen', HEYGEN_KEY);
    const row = h.db
      .prepare(`SELECT access_token_enc FROM platform_connections WHERE brand_id = ? AND platform = 'heygen'`)
      .get(brandId);

    expect(row.access_token_enc).toBeTruthy();
    expect(row.access_token_enc).not.toContain(HEYGEN_KEY);
  });

  it('rejects a key the provider does not accept, before storing it', async () => {
    const res = await connect('heygen', 'BAD-key');
    expect(res.status).toBe(401);

    const row = h.db
      .prepare(`SELECT COUNT(*) c FROM platform_connections WHERE brand_id = ? AND platform = 'heygen'`)
      .get(brandId);
    // A fresh brand would have none; this brand connected earlier, so the
    // check is that the bad key did not replace the good one.
    const conn = await api(h, `/api/video-gen/providers?brandId=${brandId}`, { token: user.token });
    const heygen = conn.body.providers.find((p: any) => p.id === 'heygen');
    expect(heygen.connected).toBe(true);
    expect(row.c).toBe(1);
  });

  it('catches a fal key pasted in the wrong format', async () => {
    const res = await connect('seedance', 'not-a-fal-key');
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('colon');
  });

  it('disconnects', async () => {
    const other = await createBrand(h, user, 'Disposable Co');
    await connect('heygen', HEYGEN_KEY, user.token, other);

    const res = await api(h, `/api/video-gen/heygen/connection?brandId=${other}`, {
      method: 'DELETE', token: user.token
    });
    expect(res.status).toBe(200);

    const after = await api(h, `/api/video-gen/providers?brandId=${other}`, { token: user.token });
    expect(after.body.providers.find((p: any) => p.id === 'heygen').connected).toBe(false);
  });
});

describe('rendering with Seedance', () => {
  beforeAll(async () => { await connect('seedance', FAL_KEY); });

  it('refuses to start without a connection', async () => {
    const bare = await createBrand(h, user, 'Unconnected Co');
    const res = await api(h, '/api/video-gen/generate', {
      method: 'POST', token: user.token,
      body: { brandId: bare, provider: 'seedance', prompt: 'a cup of coffee' }
    });
    // 409 is this platform's convention for "connect an account first".
    expect(res.status).toBe(409);
    expect(res.body.details?.code).toBe('NOT_CONNECTED');
  });

  it('queues a render and reports the estimated cost up front', async () => {
    const res = await generate({
      provider: 'seedance', prompt: 'slow pan across a roastery', resolution: '720p', durationSeconds: 5
    });

    expect(res.status).toBe(200);
    expect(res.body.job.state).toBe('queued');
    // 5s at fal's published 720p rate. A customer should see the figure before
    // the bill, not after.
    expect(res.body.job.estimatedCost).toBeCloseTo(2.37, 1);
    expect(res.body.message).toContain('$');
  });

  it('carries the job through queued and rendering to completed', async () => {
    const started = await generate({
      provider: 'seedance', prompt: 'steam rising from a cup', durationSeconds: 4
    });
    const seen: string[] = [started.body.job.state];

    let job = started.body.job;
    for (let i = 0; i < 12 && job.state !== 'completed' && job.state !== 'failed'; i++) {
      const res = await api(h, `/api/video-gen/jobs/${job.id}?brandId=${brandId}`, { token: user.token });
      job = res.body.job;
      seen.push(job.state);
    }

    expect(job.state).toBe('completed');
    // The intermediate states are what a progress indicator is built on.
    expect(seen).toContain('rendering');
  });

  it('pulls the finished video into our own store', async () => {
    const started = await generate({ provider: 'seedance', prompt: 'a latte being poured' });
    const job = await settle(user.token, brandId, started.body.job.id);

    expect(job.state).toBe('completed');
    expect(job.mediaAssetId).toBeTruthy();

    // Providers hand back a presigned link that expires. Leaving the asset
    // pointing at one means it publishes today and 404s next week.
    expect(job.videoUrl).not.toContain('/bytedance/');
    expect(job.videoUrl).toContain('/media/');
  });

  it('puts the render in the media library, where it can be published', async () => {
    const started = await generate({ provider: 'seedance', prompt: 'beans falling into a hopper' });
    const job = await settle(user.token, brandId, started.body.job.id);

    const library = await api(h, `/api/media?brandId=${brandId}`, { token: user.token });
    const asset = library.body.assets.find((a: any) => a.id === job.mediaAssetId);

    expect(asset).toBeTruthy();
    expect(asset.type).toBe('video');
    expect(asset.source).toContain('seedance');
  });

  it('records the cost against the brand budget', async () => {
    const budgetBrand = await createBrand(h, user, 'Budget Co');
    await connect('seedance', FAL_KEY, user.token, budgetBrand);

    const started = await api(h, '/api/video-gen/generate', {
      method: 'POST', token: user.token,
      body: { brandId: budgetBrand, provider: 'seedance', prompt: 'a tracking shot', resolution: '1080p', durationSeconds: 6 }
    });
    await settle(user.token, budgetBrand, started.body.job.id);

    // Generation spends real money, so it belongs on the same ledger as ad
    // spend and under the same caps.
    const spend = await api(h, `/api/governance/spend?brandId=${budgetBrand}`, { token: user.token });
    expect(spend.body.status.today).toBeGreaterThan(0);
    expect(spend.body.byDay.some((d: any) => d.campaignId.includes('videogen'))).toBe(true);
  });

  it('surfaces the provider’s own refusal rather than a bare status code', async () => {
    const res = await generate({ provider: 'seedance', prompt: 'REJECT this please' });

    expect(res.status).toBe(502);
    // The customer has to act on this themselves, so it has to say what was wrong.
    expect(res.body.error).toContain('content policy');
  });

  it('validates against what the provider accepts, before spending anything', async () => {
    const tooLong = await generate({ provider: 'seedance', prompt: 'x', durationSeconds: 90 });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error).toContain('30 seconds');

    const badRes = await generate({ provider: 'seedance', prompt: 'x', resolution: '8k' });
    expect(badRes.status).toBe(400);

    const noPrompt = await generate({ provider: 'seedance', prompt: '   ' });
    expect(noPrompt.status).toBe(400);
  });
});

describe('rendering with HeyGen', () => {
  beforeAll(async () => { await connect('heygen', HEYGEN_KEY); });

  it('waits for the agent to write before polling for a render', async () => {
    const started = await generate({ provider: 'heygen', prompt: 'announce our new opening hours' });
    const job = await settle(user.token, brandId, started.body.job.id);

    // HeyGen has two stages and no video id exists until the first finishes.
    // Treating the missing id as a failure would break every render.
    expect(job.state).toBe('completed');
    expect(job.mediaAssetId).toBeTruthy();
  });

  it('reports no cost estimate rather than inventing one', async () => {
    const res = await generate({ provider: 'heygen', prompt: 'a short welcome' });
    // HeyGen bills in plan credits, not per second. A made-up figure would be
    // worse than none, because it would land on the brand's budget.
    expect(res.body.job.estimatedCost).toBeNull();
    expect(res.body.message).toContain('plan');
  });

  it('stops when the agent asks a human a question', async () => {
    const started = await generate({ provider: 'heygen', prompt: 'ASKS for a decision' });
    const job = await settle(user.token, brandId, started.body.job.id);

    // Nothing here can answer it, so polling forever would be a job that never
    // ends and a spinner that never stops.
    expect(job.state).toBe('failed');
    expect(job.error).toContain('waiting for input');
  });

  it('reports a failed session with the provider’s reason', async () => {
    const started = await generate({ provider: 'heygen', prompt: 'BREAKS everything' });
    const job = await settle(user.token, brandId, started.body.job.id);

    expect(job.state).toBe('failed');
    expect(job.error).toContain('could not write a script');
  });
});

describe('job safety', () => {
  beforeAll(async () => { await connect('seedance', FAL_KEY); });

  it('does not let another tenant read a render', async () => {
    const started = await generate({ provider: 'seedance', prompt: 'a private render' });

    const intruder = await createUser(h, { email: 'intruder@example.com' });
    const theirBrand = await createBrand(h, intruder, 'Intruder Co');

    const res = await api(h, `/api/video-gen/jobs/${started.body.job.id}?brandId=${theirBrand}`, {
      token: intruder.token
    });
    // Reported as missing, not forbidden: a 403 would confirm the id exists.
    expect(res.status).toBe(404);
  });

  it('does not let another tenant see the job list', async () => {
    await generate({ provider: 'seedance', prompt: 'another private render' });

    const intruder = await createUser(h, { email: 'intruder2@example.com' });
    const theirBrand = await createBrand(h, intruder, 'Intruder Two');

    const res = await api(h, `/api/video-gen/jobs?brandId=${theirBrand}`, { token: intruder.token });
    expect(res.body.jobs).toHaveLength(0);
  });

  it('requires a signed-in caller', async () => {
    const res = await api(h, `/api/video-gen/providers?brandId=${brandId}`);
    expect(res.status).toBe(401);
  });

  it('leaves a terminal job alone when polled again', async () => {
    const started = await generate({ provider: 'seedance', prompt: 'settled already' });
    const first = await settle(user.token, brandId, started.body.job.id);
    expect(first.state).toBe('completed');

    const again = await api(h, `/api/video-gen/jobs/${first.id}?brandId=${brandId}`, { token: user.token });
    // Re-polling a finished job must not re-download or re-bill it.
    expect(again.body.job.completedAt).toBe(first.completedAt);
    expect(again.body.job.mediaAssetId).toBe(first.mediaAssetId);
  });

  it('fails a render whose connection was removed mid-flight', async () => {
    const brand = await createBrand(h, user, 'Revoked Co');
    await connect('seedance', FAL_KEY, user.token, brand);

    const started = await api(h, '/api/video-gen/generate', {
      method: 'POST', token: user.token,
      body: { brandId: brand, provider: 'seedance', prompt: 'will lose its key' }
    });
    await api(h, `/api/video-gen/seedance/connection?brandId=${brand}`, {
      method: 'DELETE', token: user.token
    });

    const job = await settle(user.token, brand, started.body.job.id);
    // Better a job that stops with a reason than one that polls forever.
    expect(job.state).toBe('failed');
    expect(job.error).toContain('connection was removed');
  });
});

describe('the cron finishes what the browser started', () => {
  beforeAll(async () => { await connect('seedance', FAL_KEY); });

  it('advances renders with nobody polling', async () => {
    const started = await generate({ provider: 'seedance', prompt: 'started then abandoned' });
    expect(started.body.job.state).toBe('queued');

    // A render outlives the tab that started it. Without this the video would
    // sit unfinished until someone happened to reopen the page.
    const { advanceVideoJobs } = await import('../src/server/videoGenRoutes');
    for (let i = 0; i < 6; i++) await advanceVideoJobs(25);

    const res = await api(h, `/api/video-gen/jobs/${started.body.job.id}?brandId=${brandId}`, {
      token: user.token
    });
    expect(res.body.job.state).toBe('completed');
    expect(res.body.job.mediaAssetId).toBeTruthy();
  });

  it('reports what it did', async () => {
    await generate({ provider: 'seedance', prompt: 'for the summary' });
    const { advanceVideoJobs } = await import('../src/server/videoGenRoutes');

    const summary = await advanceVideoJobs(25);
    expect(summary.considered).toBeGreaterThan(0);
  });
});
