/**
 * Client API for the 4-Stage Video Creation Pipeline.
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

export type PipelineProviderId = 'claude' | 'openai' | 'figma';
export type PipelineStage = 'storyboard' | 'figma' | 'prompts' | 'render';

export interface PipelineProviderInfo {
  id: PipelineProviderId;
  label: string;
  stageLabel: string;
  credentialLabel: string;
  credentialHint: string;
  connected: boolean;
  connection: { tokenPreview?: string; name?: string; updatedAt?: string } | null;
}

export interface VideoSkill {
  id: string;
  brandId: string;
  name: string;
  description: string;
  category: string;
  instructions: string;
  pacingGuide: string;
  visualStyle: string;
  version: number;
  iterationNotes: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StoryboardScene {
  id: string;
  order: number;
  title: string;
  durationSeconds: number;
  visualDescription: string;
  figmaScreenHint: string;
  textOverlay: string;
  voiceover: string;
  cameraMotion: string;
  transition: string;
}

export interface Storyboard {
  title: string;
  hookSummary: string;
  totalDurationSeconds: number;
  scenes: StoryboardScene[];
}

export interface FigmaScreen {
  nodeId: string;
  name: string;
  pageName: string;
  type: string;
  width: number;
  height: number;
  imageUrl: string | null;
  sceneId?: string | null;
}

export interface ChatGPTPrompts {
  masterPrompt: string;
  colorPalette: string[];
  typographyStyle: string;
  scenePrompts: Array<{
    sceneId: string;
    prompt: string;
    motionCue: string;
    overlayTiming: string;
  }>;
}

export interface CompositionScene {
  sceneId: string;
  durationSeconds: number;
  layout: 'device_frame' | 'browser_frame' | 'full_bleed' | 'split_card' | 'kinetic_title';
  headline: string;
  subtext: string;
  badge?: string;
  bgGradient: [string, string];
  accentColor: string;
  screenImageUrl: string | null;
  motion: 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'float_up';
  transition: 'fade' | 'slide_left' | 'slide_up' | 'zoom';
}

export interface ClaudeComposition {
  width: number;
  height: number;
  fps: number;
  totalDurationSeconds: number;
  scenes: CompositionScene[];
}

export interface PipelineIteration {
  id: string;
  feedback: string;
  reasoning: string;
  appliedToSkill: boolean;
  createdAt: string;
}

export interface VideoPipeline {
  id: string;
  brandId: string;
  title: string;
  brief: string;
  aspectRatio: string;
  skillId: string | null;
  currentStage: PipelineStage;
  storyboard: Storyboard | null;
  figmaFileKey: string | null;
  figmaScreens: FigmaScreen[];
  chatgptPrompts: ChatGPTPrompts | null;
  claudeComposition: ClaudeComposition | null;
  iterations: PipelineIteration[];
  mediaAssetId: string | null;
  videoUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export const videoPipelineApi = {
  connections: (brandId: string) =>
    request<{ providers: PipelineProviderInfo[] }>(
      `/api/video-pipeline/connections?brandId=${encodeURIComponent(brandId)}`
    ),

  connect: (brandId: string, provider: PipelineProviderId, apiKey: string) =>
    request<{ success: true }>(`/api/video-pipeline/connections/${provider}`, {
      method: 'POST',
      body: JSON.stringify({ brandId, apiKey })
    }),

  disconnect: (brandId: string, provider: PipelineProviderId) =>
    request<{ success: true }>(
      `/api/video-pipeline/connections/${provider}?brandId=${encodeURIComponent(brandId)}`,
      { method: 'DELETE' }
    ),

  skills: (brandId: string) =>
    request<{ skills: VideoSkill[] }>(`/api/video-pipeline/skills?brandId=${encodeURIComponent(brandId)}`),

  createSkill: (input: {
    brandId: string;
    name: string;
    description?: string;
    category?: string;
    instructions: string;
    pacingGuide?: string;
    visualStyle?: string;
  }) =>
    request<{ skill: VideoSkill }>('/api/video-pipeline/skills', {
      method: 'POST',
      body: JSON.stringify(input)
    }),

  updateSkill: (id: string, input: Partial<VideoSkill> & { brandId: string }) =>
    request<{ skill: VideoSkill }>(`/api/video-pipeline/skills/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input)
    }),

  deleteSkill: (brandId: string, id: string) =>
    request<{ success: true }>(
      `/api/video-pipeline/skills/${encodeURIComponent(id)}?brandId=${encodeURIComponent(brandId)}`,
      { method: 'DELETE' }
    ),

  pipelines: (brandId: string) =>
    request<{ pipelines: VideoPipeline[] }>(
      `/api/video-pipeline/pipelines?brandId=${encodeURIComponent(brandId)}`
    ),

  createPipeline: (input: {
    brandId: string;
    title?: string;
    brief: string;
    aspectRatio: string;
    skillId?: string | null;
  }) =>
    request<{ pipeline: VideoPipeline }>('/api/video-pipeline/pipelines', {
      method: 'POST',
      body: JSON.stringify(input)
    }),

  deletePipeline: (brandId: string, id: string) =>
    request<{ success: true }>(
      `/api/video-pipeline/pipelines/${encodeURIComponent(id)}?brandId=${encodeURIComponent(brandId)}`,
      { method: 'DELETE' }
    ),

  generateStoryboard: (pipelineId: string, input: { brandId: string; brief?: string; skillId?: string | null }) =>
    request<{ pipeline: VideoPipeline; storyboard: Storyboard }>(
      `/api/video-pipeline/pipelines/${encodeURIComponent(pipelineId)}/storyboard`,
      { method: 'POST', body: JSON.stringify(input) }
    ),

  inspectFigma: (brandId: string, figmaUrlOrKey: string) =>
    request<{ fileKey: string; fileName: string; screens: FigmaScreen[] }>(
      '/api/video-pipeline/figma/inspect',
      { method: 'POST', body: JSON.stringify({ brandId, figmaUrlOrKey }) }
    ),

  saveFigmaScreens: (pipelineId: string, input: { brandId: string; fileKey?: string | null; screens: FigmaScreen[] }) =>
    request<{ pipeline: VideoPipeline }>(
      `/api/video-pipeline/pipelines/${encodeURIComponent(pipelineId)}/figma-screens`,
      { method: 'POST', body: JSON.stringify(input) }
    ),

  generatePrompts: (pipelineId: string, brandId: string) =>
    request<{ pipeline: VideoPipeline; chatgptPrompts: ChatGPTPrompts }>(
      `/api/video-pipeline/pipelines/${encodeURIComponent(pipelineId)}/prompts`,
      { method: 'POST', body: JSON.stringify({ brandId }) }
    ),

  generateVideo: (pipelineId: string, brandId: string) =>
    request<{ pipeline: VideoPipeline; composition: ClaudeComposition }>(
      `/api/video-pipeline/pipelines/${encodeURIComponent(pipelineId)}/generate-video`,
      { method: 'POST', body: JSON.stringify({ brandId }) }
    ),

  attachRender: (pipelineId: string, input: { brandId: string; videoUrl: string; mediaAssetId?: string | null }) =>
    request<{ pipeline: VideoPipeline }>(
      `/api/video-pipeline/pipelines/${encodeURIComponent(pipelineId)}/attach-render`,
      { method: 'POST', body: JSON.stringify(input) }
    ),

  iterate: (pipelineId: string, input: { brandId: string; feedback: string; applyToSkill?: boolean }) =>
    request<{
      pipeline: VideoPipeline;
      composition: ClaudeComposition;
      skillUpdate: {
        reasoning: string;
        updatedInstructions: string;
        updatedPacingGuide: string;
        updatedVisualStyle: string;
        iterationNote: string;
      } | null;
      updatedSkill: VideoSkill | null;
    }>(`/api/video-pipeline/pipelines/${encodeURIComponent(pipelineId)}/iterate`, {
      method: 'POST',
      body: JSON.stringify(input)
    })
};
