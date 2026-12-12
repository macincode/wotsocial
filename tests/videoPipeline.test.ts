/**
 * 4-Stage Video Creation Pipeline integration tests.
 *
 * Covers:
 *   1. Claude Storyboard from Video Skill
 *   2. Figma Screens & Components access
 *   3. ChatGPT Video Prompting
 *   4. Claude Video Composition Generation & Skill Iteration
 */
import http from 'http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startHarness, api, createUser, createBrand, Harness, TestUser } from './helpers/harness';

let mockServer: http.Server;
let mockBaseUrl: string;
let h: Harness;
let user: TestUser;
let otherUser: TestUser;
let brandId: string;

const CLAUDE_KEY = 'sk-ant-test-123456';
const FIGMA_KEY = 'figd_test_123456';
const OPENAI_KEY = 'sk-openai-test-123456';

const startMockUpstream = async () => {
  mockServer = http.createServer(async (req, res) => {
    const url = req.url || '';
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const bodyText = Buffer.concat(chunks).toString('utf8');
    const body = bodyText ? JSON.parse(bodyText) : {};

    res.setHeader('Content-Type', 'application/json');

    // Anthropic verification & messages
    if (url === '/v1/models' && req.headers['x-api-key']) {
      if (req.headers['x-api-key'] !== CLAUDE_KEY) {
        res.statusCode = 401;
        return res.end(JSON.stringify({ error: { message: 'Invalid Anthropic key' } }));
      }
      return res.end(JSON.stringify({ data: [{ id: 'claude-3-5-sonnet-20241022' }] }));
    }

    if (url === '/v1/messages') {
      const promptText = String(body?.messages?.[0]?.content || '');
      let payload: any;
      if (promptText.includes('User Iteration Feedback')) {
        payload = {
          updatedComposition: {
            width: 720,
            height: 1280,
            fps: 30,
            totalDurationSeconds: 8,
            scenes: [
              {
                sceneId: 'scene-1',
                durationSeconds: 3,
                layout: 'device_frame',
                headline: 'Faster Hook',
                subtext: 'Ship 2x faster',
                badge: 'NEW',
                bgGradient: ['#0f172a', '#312e81'],
                accentColor: '#6366f1',
                screenImageUrl: 'https://figma-alpha-cdn.example.com/screen1.png',
                motion: 'zoom_in',
                transition: 'fade'
              }
            ]
          },
          skillUpdate: {
            reasoning: 'Shortened hook to 3s and emphasized dashboard screen.',
            updatedInstructions: 'Open with a 3s high-contrast hook, then showcase dashboard screen.',
            updatedPacingGuide: '3s hook, 4s UI hold',
            updatedVisualStyle: 'High-contrast dark slate with indigo accents',
            iterationNote: 'Shortened opening hook to 3s per user feedback'
          }
        };
      } else if (promptText.includes('Dimensions:')) {
        payload = {
          width: 720,
          height: 1280,
          fps: 30,
          totalDurationSeconds: 10,
          scenes: [
            {
              sceneId: 'scene-1',
              durationSeconds: 5,
              layout: 'device_frame',
              headline: 'Meet Analytics 2.0',
              subtext: 'Live metrics in one click',
              badge: 'LAUNCH',
              bgGradient: ['#0f172a', '#1e1b4b'],
              accentColor: '#6366f1',
              screenImageUrl: null,
              motion: 'zoom_in',
              transition: 'fade'
            }
          ]
        };
      } else {
        payload = {
          title: 'Analytics Launch Reel',
          hookSummary: 'Stop guessing your social ROI.',
          totalDurationSeconds: 10,
          scenes: [
            {
              id: 'scene-1',
              order: 1,
              title: 'Dashboard Hook',
              durationSeconds: 5,
              visualDescription: 'Show live analytics dashboard in a clean frame.',
              figmaScreenHint: 'Analytics Dashboard frame',
              textOverlay: 'Stop Guessing ROI',
              voiceover: 'See every campaign metric in real time.',
              cameraMotion: 'zoom_in',
              transition: 'fade'
            }
          ]
        };
      }
      return res.end(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(payload) }] }));
    }

    // OpenAI verification & chat completions
    if (url === '/v1/models' && req.headers.authorization) {
      if (req.headers.authorization !== `Bearer ${OPENAI_KEY}`) {
        res.statusCode = 401;
        return res.end(JSON.stringify({ error: { message: 'Invalid OpenAI key' } }));
      }
      return res.end(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }] }));
    }

    if (url === '/v1/chat/completions') {
      const payload = {
        masterPrompt: 'Crisp dark-mode product launch reel highlighting live analytics UI.',
        colorPalette: ['#0f172a', '#6366f1', '#ffffff'],
        typographyStyle: 'Bold geometric sans-serif',
        scenePrompts: [
          {
            sceneId: 'scene-1',
            prompt: 'Slow zoom into the Analytics Dashboard Figma frame over a dark indigo gradient.',
            motionCue: 'zoom_in 1.0 to 1.08',
            overlayTiming: '0.2s fade-in headline'
          }
        ]
      };
      return res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }));
    }

    // Figma
    if (url === '/v1/me') {
      if (req.headers['x-figma-token'] !== FIGMA_KEY) {
        res.statusCode = 403;
        return res.end(JSON.stringify({ err: 'Invalid Figma token' }));
      }
      return res.end(JSON.stringify({ id: 'fig-user-1', handle: 'Designer' }));
    }

    if (url.startsWith('/v1/files/')) {
      return res.end(JSON.stringify({
        name: 'WotSocial App Screens',
        document: {
          children: [
            {
              name: 'Mobile Screens',
              children: [
                {
                  id: '10:1',
                  name: 'Analytics Dashboard',
                  type: 'FRAME',
                  absoluteBoundingBox: { width: 390, height: 844 }
                }
              ]
            }
          ]
        }
      }));
    }

    if (url.startsWith('/v1/images/')) {
      return res.end(JSON.stringify({
        images: { '10:1': 'https://figma-alpha-cdn.example.com/screen1.png' }
      }));
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'Unhandled mock route: ' + url }));
  });

  await new Promise<void>(resolve => {
    mockServer.listen(0, '127.0.0.1', () => {
      const addr = mockServer.address() as any;
      mockBaseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
};

beforeAll(async () => {
  await startMockUpstream();
  process.env.ANTHROPIC_BASE_URL = mockBaseUrl;
  process.env.OPENAI_BASE_URL = mockBaseUrl;
  process.env.FIGMA_BASE_URL = mockBaseUrl;

  h = await startHarness();
  user = await createUser(h, { email: 'pipeline@example.com' });
  otherUser = await createUser(h, { email: 'outsider@example.com' });
  brandId = await createBrand(h, user, 'Pipeline Co');
});

afterAll(async () => {
  await h?.close();
  await new Promise<void>(resolve => mockServer?.close(() => resolve()));
});

describe('4-Stage Video Pipeline', () => {
  let skillId: string;
  let pipelineId: string;
  let inspectedScreens: any[] = [];

  it('seeds starter skills and allows creating a custom skill', async () => {
    const res = await api(h, `/api/video-pipeline/skills?brandId=${brandId}`, { token: user.token });
    expect(res.status).toBe(200);
    expect(res.body.skills.length).toBeGreaterThanOrEqual(3);

    const created = await api(h, '/api/video-pipeline/skills', {
      method: 'POST',
      token: user.token,
      body: {
        brandId,
        name: 'SaaS Launch Skill',
        instructions: 'Lead with bold problem statement, then show UI.',
        pacingGuide: '2 scenes, 5s each'
      }
    });
    expect(created.status).toBe(201);
    expect(created.body.skill.version).toBe(1);
    skillId = created.body.skill.id;
  });

  it('verifies and stores Claude, Figma, and OpenAI keys server-side', async () => {
    const bad = await api(h, '/api/video-pipeline/connections/claude', {
      method: 'POST',
      token: user.token,
      body: { brandId, apiKey: 'wrong-key' }
    });
    expect(bad.status).toBe(401);

    for (const [provider, apiKey] of [
      ['claude', CLAUDE_KEY],
      ['figma', FIGMA_KEY],
      ['openai', OPENAI_KEY]
    ] as const) {
      const ok = await api(h, `/api/video-pipeline/connections/${provider}`, {
        method: 'POST',
        token: user.token,
        body: { brandId, apiKey }
      });
      expect(ok.status).toBe(200);
    }

    const list = await api(h, `/api/video-pipeline/connections?brandId=${brandId}`, { token: user.token });
    expect(list.status).toBe(200);
    expect(list.body.providers.every((p: any) => p.connected)).toBe(true);
  });

  it('runs Stage 1: Claude generates a skill-guided storyboard', async () => {
    const created = await api(h, '/api/video-pipeline/pipelines', {
      method: 'POST',
      token: user.token,
      body: { brandId, brief: 'Launch Analytics 2.0', aspectRatio: '9:16', skillId }
    });
    expect(created.status).toBe(201);
    pipelineId = created.body.pipeline.id;

    const s1 = await api(h, `/api/video-pipeline/pipelines/${pipelineId}/storyboard`, {
      method: 'POST',
      token: user.token,
      body: { brandId }
    });
    expect(s1.status).toBe(200);
    expect(s1.body.storyboard.scenes).toHaveLength(1);
    expect(s1.body.pipeline.currentStage).toBe('figma');
  });

  it('runs Stage 2: inspects Figma file and attaches screens to scenes', async () => {
    const inspect = await api(h, '/api/video-pipeline/figma/inspect', {
      method: 'POST',
      token: user.token,
      body: { brandId, figmaUrlOrKey: 'https://www.figma.com/design/abc123XYZ098/WotSocial-App' }
    });
    expect(inspect.status).toBe(200);
    expect(inspect.body.fileKey).toBe('abc123XYZ098');
    expect(inspect.body.screens).toHaveLength(1);
    expect(inspect.body.screens[0].imageUrl).toBe('https://figma-alpha-cdn.example.com/screen1.png');

    inspectedScreens = [{ ...inspect.body.screens[0], sceneId: 'scene-1' }];
    const saved = await api(h, `/api/video-pipeline/pipelines/${pipelineId}/figma-screens`, {
      method: 'POST',
      token: user.token,
      body: { brandId, fileKey: inspect.body.fileKey, screens: inspectedScreens }
    });
    expect(saved.status).toBe(200);
    expect(saved.body.pipeline.currentStage).toBe('prompts');
    expect(saved.body.pipeline.figmaScreens).toHaveLength(1);
  });

  it('runs Stage 3: ChatGPT generates video prompting from storyboard & Figma screens', async () => {
    const s3 = await api(h, `/api/video-pipeline/pipelines/${pipelineId}/prompts`, {
      method: 'POST',
      token: user.token,
      body: { brandId }
    });
    expect(s3.status).toBe(200);
    expect(s3.body.chatgptPrompts.scenePrompts).toHaveLength(1);
    expect(s3.body.pipeline.currentStage).toBe('render');
  });

  it('runs Stage 4: Claude generates video composition, attaches render, and iterates + updates Skill', async () => {
    const gen = await api(h, `/api/video-pipeline/pipelines/${pipelineId}/generate-video`, {
      method: 'POST',
      token: user.token,
      body: { brandId }
    });
    expect(gen.status).toBe(200);
    expect(gen.body.composition.scenes[0].screenImageUrl).toBe('https://figma-alpha-cdn.example.com/screen1.png');

    const attach = await api(h, `/api/video-pipeline/pipelines/${pipelineId}/attach-render`, {
      method: 'POST',
      token: user.token,
      body: { brandId, videoUrl: 'https://cdn.example.com/render.webm', mediaAssetId: 'media-123' }
    });
    expect(attach.status).toBe(200);
    expect(attach.body.pipeline.videoUrl).toBe('https://cdn.example.com/render.webm');

    const iter = await api(h, `/api/video-pipeline/pipelines/${pipelineId}/iterate`, {
      method: 'POST',
      token: user.token,
      body: { brandId, feedback: 'Make the hook 3s and bolder contrast', applyToSkill: true }
    });
    expect(iter.status).toBe(200);
    expect(iter.body.composition.scenes[0].headline).toBe('Faster Hook');
    expect(iter.body.updatedSkill.version).toBe(2);
    expect(iter.body.updatedSkill.iterationNotes).toContain('v2: Shortened opening hook to 3s per user feedback');
  });

  it('enforces tenant isolation on pipelines and skills', async () => {
    const res = await api(h, `/api/video-pipeline/pipelines/${pipelineId}?brandId=${brandId}`, {
      token: otherUser.token
    });
    expect(res.status).toBe(404);
  });
});
