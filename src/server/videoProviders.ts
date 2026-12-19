/**
 * Video generation providers.
 *
 * The previous implementation called these from the browser, with the
 * customer's API key kept in localStorage, against two hosts that do not
 * exist: `api.seedance.ai` and `api.openart.ai` have no DNS records at all.
 * Nothing here ever rendered a video, and the key was readable by any script
 * on the page.
 *
 * What is real:
 *
 *   Seedance  ByteDance's model. It is not sold directly; fal hosts it, so
 *             that is the route. Model ids are the fal ones.
 *   HeyGen    A real REST API at api.heygen.com. Its prompt-to-video product
 *             makes presenter-led avatar videos rather than arbitrary scenes,
 *             which is a different thing and is labelled as such.
 *
 * OpenArt has no public generation API — only a web app, an OAuth MCP server
 * and a CLI — so it has no provider here. See docs/VIDEO_PROVIDERS.md.
 *
 * Both providers render asynchronously: a request is queued and polled. No
 * provider call blocks a request thread waiting for a render.
 */
import { HttpError } from './http';
import { logger } from './logging';

export type VideoProviderId = 'seedance' | 'heygen';

/** Where a job is, in provider-independent terms. */
export type JobState = 'queued' | 'rendering' | 'completed' | 'failed';

export interface GenerationRequest {
  prompt: string;
  aspectRatio: string;
  resolution: string;
  durationSeconds: number;
}

export interface StartResult {
  /** The provider's own id for the render, used for every later poll. */
  externalId: string;
  /** Opaque provider bookkeeping, stored with the job and handed back on poll. */
  cursor: Record<string, any>;
}

export type PollResult =
  | { state: 'queued' | 'rendering'; cursor: Record<string, any> }
  | { state: 'completed'; videoUrl: string; cursor: Record<string, any> }
  | { state: 'failed'; reason: string; cursor: Record<string, any> };

export interface VideoProvider {
  id: VideoProviderId;
  label: string;
  /** What this provider actually produces, in the user's words. */
  description: string;
  /** Where the customer gets the key, so the UI can say so. */
  credentialLabel: string;
  credentialHint: string;
  resolutions: string[];
  aspectRatios: string[];
  maxDurationSeconds: number;
  /** Confirms a key works before it is stored, and names the account. */
  verify(apiKey: string): Promise<{ accountLabel: string; detail?: Record<string, any> }>;
  start(apiKey: string, request: GenerationRequest): Promise<StartResult>;
  poll(apiKey: string, externalId: string, cursor: Record<string, any>): Promise<PollResult>;
  /** Estimated spend in USD, or null when the provider publishes no rate. */
  estimateCost(request: GenerationRequest): number | null;
}

/* ------------------------------------------------------------------ */
/* Shared HTTP                                                         */
/* ------------------------------------------------------------------ */

const FAL_BASE = () => (process.env.FAL_BASE_URL || 'https://queue.fal.run').replace(/\/$/, '');
const HEYGEN_BASE = () => (process.env.HEYGEN_BASE_URL || 'https://api.heygen.com').replace(/\/$/, '');

interface FetchResult { ok: boolean; status: number; body: any }

const jsonFetch = async (url: string, init: RequestInit, timeoutMs = 30_000): Promise<FetchResult> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let body: any = {};
    if (text) {
      try { body = JSON.parse(text); }
      catch { body = { raw: text.slice(0, 400) }; }
    }
    return { ok: res.ok, status: res.status, body };
  } catch (err: any) {
    if (err?.name === 'AbortError') throw new HttpError(504, `${hostOf(url)} did not respond in time.`);
    throw new HttpError(502, `Could not reach ${hostOf(url)}: ${err?.message || 'network error'}`);
  } finally {
    clearTimeout(timer);
  }
};

/** Only the host, so an error can name the service without leaking a key in a query. */
const hostOf = (url: string) => {
  try { return new URL(url).host; } catch { return url; }
};

/**
 * Provider errors carry the provider's own words where it gave any.
 *
 * A bare "HTTP 422" tells a customer nothing about which input their provider
 * rejected, and these are the errors they have to act on themselves.
 */
const providerError = (provider: string, result: FetchResult, fallback: string): HttpError => {
  const body = result.body || {};
  const detail =
    body.detail?.[0]?.msg || body.detail || body.error?.message || body.message ||
    body.error || body.raw || fallback;
  const status = result.status === 401 || result.status === 403 ? 401 : 502;
  return new HttpError(
    status,
    status === 401
      ? `${provider} rejected the API key. Check it is current and has generation access.`
      : `${provider}: ${String(detail).slice(0, 300)}`,
    { code: 'PROVIDER_ERROR', provider, providerStatus: result.status }
  );
};

/* ================================================================== */
/* Seedance, via fal                                                   */
/* ================================================================== */

/**
 * fal's published per-second rates, in USD.
 *
 * These drive the spend figure recorded against the brand's budget. They are
 * a published list price, not a quote: a rate change at fal shows up on their
 * invoice before it shows up here.
 */
const SEEDANCE_RATE_PER_SECOND: Record<string, number> = {
  '480p': 0.2205,
  '720p': 0.4730,
  '1080p': 1.164,
  '4k': 1.840
};

const SEEDANCE_MODEL = () =>
  process.env.SEEDANCE_MODEL || 'bytedance/seedance-2.5/us/text-to-video';

/** fal keys are `id:secret`; the whole string is the credential. */
const falHeaders = (apiKey: string) => ({
  'Content-Type': 'application/json',
  Authorization: `Key ${apiKey}`
});

const seedance: VideoProvider = {
  id: 'seedance',
  label: 'Seedance',
  description:
    'ByteDance Seedance 2.5, hosted by fal. Generates a scene from a text prompt, with audio. Best for product and lifestyle footage.',
  credentialLabel: 'fal API key',
  credentialHint:
    'Seedance is not sold directly — fal hosts it. Create a key at fal.ai/dashboard/keys. It looks like `id:secret`.',
  resolutions: ['480p', '720p', '1080p', '4k'],
  aspectRatios: ['16:9', '9:16', '1:1'],
  maxDurationSeconds: 30,

  async verify(apiKey) {
    // fal has no "whoami", so the key is checked by the first render. A
    // structural check at least catches a pasted placeholder immediately.
    if (!apiKey.includes(':')) {
      throw new HttpError(
        400,
        'That does not look like a fal key. A fal key is two parts separated by a colon, as shown on fal.ai/dashboard/keys.'
      );
    }
    return { accountLabel: `fal (${apiKey.split(':')[0].slice(0, 8)}…)` };
  },

  async start(apiKey, request) {
    const result = await jsonFetch(`${FAL_BASE()}/${SEEDANCE_MODEL()}`, {
      method: 'POST',
      headers: falHeaders(apiKey),
      body: JSON.stringify({
        prompt: request.prompt,
        resolution: request.resolution,
        aspect_ratio: request.aspectRatio,
        duration: request.durationSeconds,
        generate_audio: true
      })
    });

    if (!result.ok) throw providerError('Seedance (fal)', result, `HTTP ${result.status}`);

    const requestId = result.body?.request_id;
    if (!requestId) {
      throw new HttpError(502, 'fal accepted the request but returned no request id, so the render cannot be tracked.');
    }

    // fal returns the exact URLs to poll. Using them rather than rebuilding
    // the path keeps this working if they reorganise their routes.
    return {
      externalId: String(requestId),
      cursor: {
        statusUrl: result.body?.status_url || null,
        responseUrl: result.body?.response_url || null
      }
    };
  },

  async poll(apiKey, externalId, cursor) {
    const base = `${FAL_BASE()}/${SEEDANCE_MODEL().split('/').slice(0, 2).join('/')}`;
    const statusUrl = cursor.statusUrl || `${base}/requests/${externalId}/status`;

    const status = await jsonFetch(statusUrl, { headers: falHeaders(apiKey) });
    if (!status.ok) throw providerError('Seedance (fal)', status, `HTTP ${status.status}`);

    const phase = String(status.body?.status || '').toUpperCase();

    if (phase === 'IN_QUEUE') return { state: 'queued', cursor };
    if (phase === 'IN_PROGRESS') return { state: 'rendering', cursor };

    if (phase !== 'COMPLETED' && phase !== 'OK') {
      // fal reports a terminal failure through the status payload rather than
      // an HTTP error, so an unrecognised phase must not read as success.
      return {
        state: 'failed',
        reason: String(status.body?.error || status.body?.detail || `fal reported status "${phase || 'unknown'}"`).slice(0, 300),
        cursor
      };
    }

    const responseUrl = cursor.responseUrl || `${base}/requests/${externalId}`;
    const payload = await jsonFetch(responseUrl, { headers: falHeaders(apiKey) });
    if (!payload.ok) throw providerError('Seedance (fal)', payload, `HTTP ${payload.status}`);

    const videoUrl = payload.body?.video?.url;
    if (!videoUrl) {
      return { state: 'failed', reason: 'fal reported the render complete but returned no video URL.', cursor };
    }

    return { state: 'completed', videoUrl: String(videoUrl), cursor };
  },

  estimateCost(request) {
    const rate = SEEDANCE_RATE_PER_SECOND[request.resolution];
    if (!rate) return null;
    return Number((rate * request.durationSeconds).toFixed(2));
  }
};

/* ================================================================== */
/* HeyGen                                                              */
/* ================================================================== */

const heygenHeaders = (apiKey: string) => ({
  'Content-Type': 'application/json',
  'x-api-key': apiKey
});

const heygen: VideoProvider = {
  id: 'heygen',
  label: 'HeyGen',
  description:
    'HeyGen Video Agent. Turns a prompt into a presenter-led avatar video with a spoken script. Best for explainers and announcements, not b-roll.',
  credentialLabel: 'HeyGen API key',
  credentialHint: 'Create a key at platform.heygen.com/api-keys.',
  resolutions: ['720p', '1080p'],
  aspectRatios: ['16:9', '9:16'],
  maxDurationSeconds: 300,

  async verify(apiKey) {
    const result = await jsonFetch(`${HEYGEN_BASE()}/v2/user/remaining_quota`, {
      headers: heygenHeaders(apiKey)
    });
    if (!result.ok) throw providerError('HeyGen', result, `HTTP ${result.status}`);

    const quota = result.body?.data?.remaining_quota;
    return {
      accountLabel: 'HeyGen',
      detail: typeof quota === 'number' ? { remainingQuota: quota } : undefined
    };
  },

  async start(apiKey, request) {
    // HeyGen takes orientation rather than an aspect ratio, and decides the
    // frame itself.
    const orientation = request.aspectRatio === '9:16' ? 'portrait' : 'landscape';

    const result = await jsonFetch(`${HEYGEN_BASE()}/v3/video-agents`, {
      method: 'POST',
      headers: heygenHeaders(apiKey),
      body: JSON.stringify({ prompt: request.prompt, orientation })
    });

    if (!result.ok) throw providerError('HeyGen', result, `HTTP ${result.status}`);

    const sessionId = result.body?.data?.session_id || result.body?.session_id;
    if (!sessionId) {
      throw new HttpError(502, 'HeyGen accepted the prompt but returned no session id, so the render cannot be tracked.');
    }

    return { externalId: String(sessionId), cursor: { stage: 'session', videoId: null } };
  },

  async poll(apiKey, externalId, cursor) {
    // Two stages: the agent writes and storyboards, and only then does a video
    // id exist to poll for the render itself.
    if (cursor.stage === 'session' || !cursor.videoId) {
      const session = await jsonFetch(`${HEYGEN_BASE()}/v3/video-agents/${externalId}`, {
        headers: heygenHeaders(apiKey)
      });
      if (!session.ok) throw providerError('HeyGen', session, `HTTP ${session.status}`);

      const data = session.body?.data || session.body || {};
      const status = String(data.status || '').toLowerCase();

      if (status === 'failed') {
        return {
          state: 'failed',
          reason: String(data.failure_message || data.error || 'HeyGen reported the session failed.').slice(0, 300),
          cursor
        };
      }
      if (status === 'waiting_for_input') {
        // The agent wants a decision from a human. Nothing here can answer it,
        // so the job stops rather than polling forever.
        return {
          state: 'failed',
          reason: 'HeyGen is waiting for input on this session. Open it in HeyGen to continue, then generate again.',
          cursor
        };
      }

      const videoId = data.video_id;
      if (!videoId) return { state: status === 'generating' ? 'rendering' : 'queued', cursor };

      cursor = { stage: 'video', videoId: String(videoId) };
    }

    const video = await jsonFetch(`${HEYGEN_BASE()}/v3/videos/${cursor.videoId}`, {
      headers: heygenHeaders(apiKey)
    });
    if (!video.ok) throw providerError('HeyGen', video, `HTTP ${video.status}`);

    const data = video.body?.data || video.body || {};
    const status = String(data.status || '').toLowerCase();

    if (status === 'failed') {
      return {
        state: 'failed',
        reason: String(data.failure_message || data.error || 'HeyGen reported the render failed.').slice(0, 300),
        cursor
      };
    }
    if (status !== 'completed') return { state: 'rendering', cursor };

    const videoUrl = data.video_url;
    if (!videoUrl) {
      return { state: 'failed', reason: 'HeyGen reported the render complete but returned no video URL.', cursor };
    }

    return { state: 'completed', videoUrl: String(videoUrl), cursor };
  },

  estimateCost() {
    // HeyGen bills in plan credits, not per second, so there is no rate to
    // compute from. Reporting a made-up figure would be worse than none.
    return null;
  }
};

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

export const VIDEO_PROVIDERS: Record<VideoProviderId, VideoProvider> = { seedance, heygen };

export const isVideoProviderId = (value: any): value is VideoProviderId =>
  value === 'seedance' || value === 'heygen';

export const getVideoProvider = (id: string): VideoProvider => {
  if (!isVideoProviderId(id)) {
    throw new HttpError(
      400,
      `Unknown video provider "${id}". Available: ${Object.keys(VIDEO_PROVIDERS).join(', ')}.`
    );
  }
  return VIDEO_PROVIDERS[id];
};

/** Validates generation inputs against what the chosen provider accepts. */
export const normaliseRequest = (
  provider: VideoProvider,
  input: { prompt?: any; aspectRatio?: any; resolution?: any; durationSeconds?: any }
): GenerationRequest => {
  const prompt = String(input.prompt || '').trim();
  if (!prompt) throw new HttpError(400, 'A prompt is required.');
  if (prompt.length > 10_000) throw new HttpError(400, 'That prompt is longer than any provider accepts (10,000 characters).');

  const aspectRatio = String(input.aspectRatio || provider.aspectRatios[0]);
  if (!provider.aspectRatios.includes(aspectRatio)) {
    throw new HttpError(400, `${provider.label} supports ${provider.aspectRatios.join(', ')}, not ${aspectRatio}.`);
  }

  const resolution = String(input.resolution || '720p');
  if (!provider.resolutions.includes(resolution)) {
    throw new HttpError(400, `${provider.label} supports ${provider.resolutions.join(', ')}, not ${resolution}.`);
  }

  const durationSeconds = Math.round(Number(input.durationSeconds ?? 5));
  if (!Number.isFinite(durationSeconds) || durationSeconds < 1) {
    throw new HttpError(400, 'Duration must be a whole number of seconds, at least 1.');
  }
  if (durationSeconds > provider.maxDurationSeconds) {
    throw new HttpError(400, `${provider.label} renders up to ${provider.maxDurationSeconds} seconds.`);
  }

  return { prompt, aspectRatio, resolution, durationSeconds };
};

export { logger };
