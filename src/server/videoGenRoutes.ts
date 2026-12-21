/**
 * Video generation: connections, renders and the job queue behind them.
 *
 * Generation used to run in the browser against hosts that do not resolve,
 * with the customer's API key in localStorage. It now works like every other
 * integration here: the key lives in the encrypted vault, the call is made by
 * the server, and the finished video is pulled into our own media store so it
 * has a durable URL that a platform can fetch.
 *
 * That last step matters. Providers hand back a presigned link that expires,
 * so a video left as a provider URL would publish correctly today and 404
 * next week.
 */
import { Router, Request, Response } from 'express';
import {
  upsertConnection, getConnection, deleteConnection, toPublicConnection,
  saveRow, selectRows, q, stringifyJson, parseJson, timestamp, num, ensureStoreReady
} from './store';
import { asyncHandler, badRequest, notFound, requireParam, currentUserId, HttpError, notConnected } from './http';
import { requireOwnedBrand, requireUser, audit } from './authMiddleware';
import { randomId } from './crypto';
import { logger } from './logging';
import { createNotification } from './notifications';
import { putMedia } from './mediaStore';
import { recordSpend } from './governance';
import {
  VIDEO_PROVIDERS, VideoProviderId, getVideoProvider, isVideoProviderId,
  normaliseRequest, JobState
} from './videoProviders';

const router = Router();

/** A render can run for minutes; this bounds how long we keep polling it. */
const JOB_TIMEOUT_MS = Number(process.env.VIDEO_JOB_TIMEOUT_MS || 30 * 60 * 1000);

/** Cap on the video we will pull into our own store, to bound memory. */
const MAX_VIDEO_BYTES = Number(process.env.MAX_VIDEO_BYTES || 256 * 1024 * 1024);

/* ------------------------------------------------------------------ */
/* Providers                                                           */
/* ------------------------------------------------------------------ */

/** What the UI needs to render the picker, including what is connected. */
router.get('/providers', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);

  const providers = await Promise.all(
    Object.values(VIDEO_PROVIDERS).map(async provider => {
      const conn = await getConnection(brandId, provider.id).catch(() => null);
      return {
        id: provider.id,
        label: provider.label,
        description: provider.description,
        credentialLabel: provider.credentialLabel,
        credentialHint: provider.credentialHint,
        resolutions: provider.resolutions,
        aspectRatios: provider.aspectRatios,
        maxDurationSeconds: provider.maxDurationSeconds,
        connected: Boolean(conn?.accessToken),
        connection: conn ? toPublicConnection(conn) : null
      };
    })
  );

  res.json({ providers });
}));

router.post('/:provider/connect', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const userId = currentUserId(req);
  const provider = getVideoProvider(req.params.provider);
  const apiKey = requireParam(req.body.apiKey, 'apiKey').trim();

  // Checked before it is stored, so a bad key fails here rather than halfway
  // through someone's first render.
  const verified = await provider.verify(apiKey);

  const connection = await upsertConnection({
    userId,
    brandId,
    platform: provider.id,
    externalId: provider.id,
    name: verified.accountLabel,
    accessToken: apiKey,
    metadata: verified.detail || {}
  });

  audit(req, {
    action: 'videogen.connect', targetType: 'connection', targetId: connection.id,
    brandId, detail: { provider: provider.id }
  });

  res.json({ success: true, connection: toPublicConnection(connection) });
}));

router.delete('/:provider/connection', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const provider = getVideoProvider(req.params.provider);

  await deleteConnection(brandId, provider.id);
  audit(req, {
    action: 'videogen.disconnect', targetType: 'connection', targetId: provider.id,
    brandId, detail: { provider: provider.id }
  });

  res.json({ success: true });
}));

/* ------------------------------------------------------------------ */
/* Jobs                                                                */
/* ------------------------------------------------------------------ */

const jobToPublic = (row: any) => ({
  id: row.id,
  brandId: row.brand_id,
  provider: row.provider,
  prompt: row.prompt,
  aspectRatio: row.aspect_ratio,
  resolution: row.resolution,
  durationSeconds: num(row.duration_seconds),
  state: row.state as JobState,
  videoUrl: row.video_url || null,
  mediaAssetId: row.media_asset_id || null,
  estimatedCost: row.estimated_cost ? Number(row.estimated_cost) : null,
  error: row.error || null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  completedAt: row.completed_at || null
});

const loadJob = async (jobId: string, brandId?: string) => {
  await ensureStoreReady();
  const rows = await q<any>('SELECT * FROM video_jobs WHERE id = $1 LIMIT 1', [jobId]);
  const row = rows[0];
  // A job from another brand is reported as missing rather than forbidden, so
  // the response does not confirm that someone else's job id exists.
  if (!row || (brandId && row.brand_id !== brandId)) throw notFound('That render does not exist.');
  return row;
};

router.post('/generate', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const userId = currentUserId(req);

  const provider = getVideoProvider(requireParam(req.body.provider, 'provider'));
  const conn = await getConnection(brandId, provider.id);
  if (!conn?.accessToken) throw notConnected(provider.label);

  const request = normaliseRequest(provider, req.body);
  const started = await provider.start(conn.accessToken, request);
  const estimatedCost = provider.estimateCost(request);

  const id = randomId('vjob');
  const ts = timestamp();

  await saveRow('video_jobs', {
    id,
    brand_id: brandId,
    user_id: userId,
    provider: provider.id,
    external_id: started.externalId,
    prompt: request.prompt,
    aspect_ratio: request.aspectRatio,
    resolution: request.resolution,
    duration_seconds: String(request.durationSeconds),
    state: 'queued',
    cursor: stringifyJson(started.cursor),
    estimated_cost: estimatedCost === null ? '' : String(estimatedCost),
    created_at: ts,
    updated_at: ts
  });

  audit(req, {
    action: 'videogen.start', targetType: 'video_job', targetId: id, brandId,
    detail: { provider: provider.id, resolution: request.resolution, durationSeconds: request.durationSeconds }
  });

  logger.info('video render queued', {
    jobId: id, provider: provider.id, brandId, estimatedCost
  });

  const row = await loadJob(id);
  res.json({
    success: true,
    job: jobToPublic(row),
    // Said plainly, because the figure lands on their ad budget.
    message: estimatedCost === null
      ? `Queued with ${provider.label}. It bills against your ${provider.label} plan.`
      : `Queued with ${provider.label}. Estimated cost $${estimatedCost.toFixed(2)}.`
  });
}));

/** Polls the provider and returns the job as it now stands. */
router.get('/jobs/:id', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const row = await loadJob(req.params.id, brandId);
  const advanced = await advanceJob(row);
  res.json({ job: jobToPublic(advanced) });
}));

router.get('/jobs', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  await ensureStoreReady();

  const rows = await selectRows<any>(
    'video_jobs', 'brand_id = $1', [brandId], 'ORDER BY created_at DESC LIMIT 100'
  );
  res.json({ jobs: rows.map(jobToPublic) });
}));

/* ------------------------------------------------------------------ */
/* The job driver                                                      */
/* ------------------------------------------------------------------ */

const markFailed = async (row: any, reason: string) => {
  const ts = timestamp();
  await saveRow('video_jobs', { ...row, state: 'failed', error: reason.slice(0, 500), updated_at: ts });
  await createNotification({
    userId: row.user_id || null,
    brandId: row.brand_id,
    type: 'video.failed',
    severity: 'error',
    title: 'AI video render failed',
    message: reason.slice(0, 240),
    link: '/video-studio',
    metadata: { jobId: row.id, provider: row.provider }
  });
  logger.warn('video render failed', { jobId: row.id, provider: row.provider, reason });
  return { ...row, state: 'failed', error: reason.slice(0, 500), updated_at: ts };
};

/**
 * Pulls the finished video into our own store.
 *
 * Provider URLs are presigned and expire, so a job is only complete once the
 * bytes are ours. If this step fails the job is not marked complete — better a
 * visible failure than a media asset pointing at a link that dies quietly.
 */
const captureVideo = async (row: any, videoUrl: string) => {
  const res = await fetch(videoUrl);
  if (!res.ok) throw new Error(`downloading the finished video returned HTTP ${res.status}`);

  const declared = Number(res.headers.get('content-length') || 0);
  if (declared && declared > MAX_VIDEO_BYTES) {
    throw new Error(`the finished video is ${Math.round(declared / 1e6)}MB, over the ${Math.round(MAX_VIDEO_BYTES / 1e6)}MB limit`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.length) throw new Error('the provider returned an empty file');
  // Content-length is advisory; the real size is only known once it is read.
  if (buffer.length > MAX_VIDEO_BYTES) {
    throw new Error(`the finished video is ${Math.round(buffer.length / 1e6)}MB, over the ${Math.round(MAX_VIDEO_BYTES / 1e6)}MB limit`);
  }

  const contentType = (res.headers.get('content-type') || 'video/mp4').split(';')[0].trim();
  const stored = await putMedia({
    buffer,
    contentType,
    brandId: row.brand_id,
    filename: `${row.provider}-render`
  });

  const existing = await selectRows<any>(
    'media_assets', 'brand_id = $1 AND storage_key = $2', [row.brand_id, stored.key]
  );
  const assetId = existing[0]?.id || randomId('media');

  await saveRow('media_assets', {
    id: assetId,
    brand_id: row.brand_id,
    user_id: row.user_id,
    title: String(row.prompt || 'Generated video').slice(0, 120),
    url: stored.url,
    type: stored.kind,
    source: `${row.provider}-generated`,
    mime_type: stored.contentType,
    bytes: String(stored.bytes),
    storage_key: stored.key,
    created_at: existing[0]?.created_at || timestamp()
  });

  return { assetId, url: stored.url };
};

/**
 * Advances one job by a single provider poll.
 *
 * Terminal jobs are returned untouched, so this is safe to call from the HTTP
 * route and the cron at the same time.
 */
export const advanceJob = async (row: any): Promise<any> => {
  if (row.state === 'completed' || row.state === 'failed') return row;

  const startedAt = Date.parse(row.created_at || '') || Date.now();
  if (Date.now() - startedAt > JOB_TIMEOUT_MS) {
    return markFailed(row, `The render did not finish within ${Math.round(JOB_TIMEOUT_MS / 60000)} minutes.`);
  }

  if (!isVideoProviderId(row.provider)) {
    return markFailed(row, `Unknown provider "${row.provider}".`);
  }
  const provider = VIDEO_PROVIDERS[row.provider];

  const conn = await getConnection(row.brand_id, provider.id).catch(() => null);
  if (!conn?.accessToken) {
    return markFailed(row, `The ${provider.label} connection was removed before this render finished.`);
  }

  let result;
  try {
    result = await provider.poll(conn.accessToken, row.external_id, parseJson(row.cursor, {}));
  } catch (err: any) {
    // A transient network problem must not kill a render that is still going,
    // so the job stays where it is and the next poll tries again.
    logger.warn('video poll failed, will retry', {
      jobId: row.id, provider: row.provider, detail: err?.message
    });
    return row;
  }

  const ts = timestamp();

  if (result.state === 'failed') return markFailed(row, result.reason);

  if (result.state !== 'completed') {
    const next = { ...row, state: result.state, cursor: stringifyJson(result.cursor), updated_at: ts };
    await saveRow('video_jobs', next);
    return next;
  }

  let captured;
  try {
    captured = await captureVideo(row, result.videoUrl);
  } catch (err: any) {
    return markFailed(row, `The render finished but could not be saved: ${err?.message || 'unknown error'}.`);
  }

  // Generation spends real money, so it belongs on the same ledger as ad
  // spend and under the same caps the brand already sets.
  const cost = row.estimated_cost ? Number(row.estimated_cost) : 0;
  if (cost > 0) {
    await recordSpend({
      brandId: row.brand_id,
      campaignId: `videogen_${row.provider}`,
      amount: cost,
      currency: 'USD',
      forDate: new Date().toISOString().slice(0, 10)
    }).catch(err => logger.warn('could not record generation spend', { jobId: row.id, detail: err?.message }));
  }

  const next = {
    ...row,
    state: 'completed',
    cursor: stringifyJson(result.cursor),
    video_url: captured.url,
    media_asset_id: captured.assetId,
    error: '',
    updated_at: ts,
    completed_at: ts
  };
  await saveRow('video_jobs', next);

  await createNotification({
    userId: row.user_id || null,
    brandId: row.brand_id,
    type: 'video.completed',
    severity: 'success',
    title: 'AI video render ready',
    message: `"${String(row.prompt || 'Video render').slice(0, 100)}" finished and saved to Media Vault.`,
    link: '/video-studio',
    metadata: { jobId: row.id, provider: row.provider, mediaAssetId: captured.assetId }
  });

  logger.info('video render completed', {
    jobId: row.id, provider: row.provider, brandId: row.brand_id, mediaAssetId: captured.assetId
  });

  return next;
};

/**
 * Advances every unfinished job.
 *
 * Called by the cron, so a render still completes and lands in the media
 * library when the person who started it has closed the tab.
 */
export const advanceVideoJobs = async (limit = 25): Promise<{
  considered: number; completed: number; failed: number; pending: number;
}> => {
  await ensureStoreReady();
  const rows = await q<any>(
    `SELECT * FROM video_jobs WHERE state IN ('queued', 'rendering') ORDER BY created_at ASC LIMIT $1`,
    [limit]
  );

  let completed = 0, failed = 0, pending = 0;
  for (const row of rows) {
    try {
      const next = await advanceJob(row);
      if (next.state === 'completed') completed++;
      else if (next.state === 'failed') failed++;
      else pending++;
    } catch (err: any) {
      // One job's provider being down must not stop the rest of the run.
      pending++;
      logger.warn('advancing a video job threw', { jobId: row.id, detail: err?.message });
    }
  }

  return { considered: rows.length, completed, failed, pending };
};

export default router;
