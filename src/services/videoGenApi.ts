/**
 * Client for server-side video generation.
 *
 * Generation used to happen in this file's predecessor: the browser held the
 * customer's API key in localStorage and called the provider directly. The
 * key was readable by any script on the page, and the render could not outlive
 * the tab. Both now live on the server; this module only starts jobs and
 * watches them.
 */
import { IntegrationError } from './integrationsApi';
import { authFetch } from '../apiClient';

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  let res: Response;
  try {
    res = await authFetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) }
    });
  } catch (err: any) {
    throw new IntegrationError({
      message: `Could not reach the WotSocial server (${err?.message || 'network error'}).`,
      status: 0
    });
  }

  const text = await res.text();
  let body: any = {};
  if (text) {
    try { body = JSON.parse(text); }
    catch {
      throw new IntegrationError({
        message: `Unexpected server response (HTTP ${res.status}).`,
        status: res.status
      });
    }
  }

  if (!res.ok) {
    throw new IntegrationError({
      message: body?.error || `Request failed with HTTP ${res.status}`,
      status: res.status,
      notConnected: body?.details?.code === 'NOT_CONNECTED',
      details: body?.details
    });
  }
  return body as T;
};

export type VideoProviderId = 'seedance' | 'heygen';
export type JobState = 'queued' | 'rendering' | 'completed' | 'failed';

export interface VideoProviderInfo {
  id: VideoProviderId;
  label: string;
  description: string;
  credentialLabel: string;
  credentialHint: string;
  resolutions: string[];
  aspectRatios: string[];
  maxDurationSeconds: number;
  connected: boolean;
  connection: { tokenPreview?: string; name?: string; updatedAt?: string } | null;
}

export interface VideoJob {
  id: string;
  brandId: string;
  provider: VideoProviderId;
  prompt: string;
  aspectRatio: string;
  resolution: string;
  durationSeconds: number;
  state: JobState;
  videoUrl: string | null;
  mediaAssetId: string | null;
  estimatedCost: number | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export const videoGenApi = {
  providers: (brandId: string) =>
    request<{ providers: VideoProviderInfo[] }>(
      `/api/video-gen/providers?brandId=${encodeURIComponent(brandId)}`
    ),

  connect: (brandId: string, provider: VideoProviderId, apiKey: string) =>
    request<{ success: true }>(`/api/video-gen/${provider}/connect`, {
      method: 'POST',
      body: JSON.stringify({ brandId, apiKey })
    }),

  disconnect: (brandId: string, provider: VideoProviderId) =>
    request<{ success: true }>(
      `/api/video-gen/${provider}/connection?brandId=${encodeURIComponent(brandId)}`,
      { method: 'DELETE' }
    ),

  generate: (input: {
    brandId: string;
    provider: VideoProviderId;
    prompt: string;
    aspectRatio: string;
    resolution: string;
    durationSeconds: number;
  }) =>
    request<{ success: true; job: VideoJob; message: string }>('/api/video-gen/generate', {
      method: 'POST',
      body: JSON.stringify(input)
    }),

  job: (brandId: string, jobId: string) =>
    request<{ job: VideoJob }>(
      `/api/video-gen/jobs/${encodeURIComponent(jobId)}?brandId=${encodeURIComponent(brandId)}`
    ),

  jobs: (brandId: string) =>
    request<{ jobs: VideoJob[] }>(`/api/video-gen/jobs?brandId=${encodeURIComponent(brandId)}`)
};

/**
 * Polls a job to a terminal state.
 *
 * The server is the one talking to the provider, so this only has to ask it
 * what changed. The interval is deliberately unhurried — a render takes
 * minutes, and hammering the endpoint would only spend the brand's rate limit.
 */
export const watchJob = (
  brandId: string,
  jobId: string,
  onUpdate: (job: VideoJob) => void,
  options: { intervalMs?: number; signal?: AbortSignal } = {}
): Promise<VideoJob> => {
  const intervalMs = options.intervalMs ?? 5000;

  return new Promise((resolve, reject) => {
    let stopped = false;
    const stop = () => { stopped = true; };
    options.signal?.addEventListener('abort', stop, { once: true });

    const tick = async () => {
      if (stopped) return;
      try {
        const { job } = await videoGenApi.job(brandId, jobId);
        if (stopped) return;
        onUpdate(job);

        if (job.state === 'completed' || job.state === 'failed') {
          resolve(job);
          return;
        }
        setTimeout(tick, intervalMs);
      } catch (err) {
        // A single failed poll is usually a blip; the render carries on
        // server-side either way, so this keeps watching rather than
        // declaring a failure the job itself has not reported.
        if (stopped) return;
        setTimeout(tick, intervalMs * 2);
      }
    };

    tick();
  });
};

export const JOB_STATE_LABEL: Record<JobState, string> = {
  queued: 'Queued',
  rendering: 'Rendering',
  completed: 'Ready',
  failed: 'Failed'
};
