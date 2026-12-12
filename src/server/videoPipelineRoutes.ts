/**
 * 4-Stage Video Creation Pipeline Routes.
 *
 * Stage 1: Claude — Video Storyboard based on the Skill
 * Stage 2: Figma — Connected app/web screens & components access
 * Stage 3: ChatGPT (OpenAI) — Video prompting synthesis
 * Stage 4: Claude — Motion-composition video generation & Skill iteration
 */
import { Router, Request, Response } from 'express';
import {
  upsertConnection, getConnection, deleteConnection, toPublicConnection,
  saveRow, selectRows, q, stringifyJson, parseJson, timestamp, num, ensureStoreReady
} from './store';
import { asyncHandler, badRequest, notFound, requireParam, currentUserId, HttpError, notConnected } from './http';
import { requireOwnedBrand, audit } from './authMiddleware';
import { randomId } from './crypto';
import { safeParseJSON } from '../services/jsonParser';

const router = Router();

export type PipelineProviderId = 'claude' | 'openai' | 'figma';
export type PipelineStage = 'storyboard' | 'figma' | 'prompts' | 'render';

const ANTHROPIC_BASE = () => (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
const OPENAI_BASE = () => (process.env.OPENAI_BASE_URL || 'https://api.openai.com').replace(/\/$/, '');
const FIGMA_BASE = () => (process.env.FIGMA_BASE_URL || 'https://api.figma.com').replace(/\/$/, '');

const CLAUDE_MODEL = () => process.env.CLAUDE_VIDEO_MODEL || 'claude-3-5-sonnet-20241022';
const OPENAI_MODEL = () => process.env.OPENAI_VIDEO_MODEL || 'gpt-4o-mini';

const PIPELINE_PROVIDERS: Record<PipelineProviderId, {
  id: PipelineProviderId;
  label: string;
  stageLabel: string;
  credentialLabel: string;
  credentialHint: string;
}> = {
  claude: {
    id: 'claude',
    label: 'Anthropic Claude',
    stageLabel: 'Stages 1 & 4 — Storyboard, Video Generation & Skill Iteration',
    credentialLabel: 'Anthropic API key',
    credentialHint: 'Starts with sk-ant-… from console.anthropic.com.'
  },
  figma: {
    id: 'figma',
    label: 'Figma',
    stageLabel: 'Stage 2 — App & Web Screens / Components',
    credentialLabel: 'Figma Personal Access Token',
    credentialHint: 'Starts with figd_… from Figma Account Settings → Personal access tokens.'
  },
  openai: {
    id: 'openai',
    label: 'OpenAI ChatGPT',
    stageLabel: 'Stage 3 — Video Prompting',
    credentialLabel: 'OpenAI API key',
    credentialHint: 'Starts with sk-… from platform.openai.com/api-keys.'
  }
};

const isPipelineProvider = (v: string): v is PipelineProviderId =>
  v === 'claude' || v === 'openai' || v === 'figma';

/* ------------------------------------------------------------------ */
/* HTTP Helpers                                                        */
/* ------------------------------------------------------------------ */

const jsonFetch = async (url: string, init: RequestInit, timeoutMs = 45_000) => {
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
    if (err?.name === 'AbortError') throw new HttpError(504, `${url} timed out.`);
    throw new HttpError(502, `Network error reaching upstream service: ${err?.message || 'unknown'}`);
  } finally {
    clearTimeout(timer);
  }
};

const verifyProviderKey = async (provider: PipelineProviderId, apiKey: string): Promise<string> => {
  if (provider === 'claude') {
    const res = await jsonFetch(`${ANTHROPIC_BASE()}/v1/models`, {
      method: 'GET',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      }
    });
    if (!res.ok) {
      const msg = res.body?.error?.message || `HTTP ${res.status}`;
      throw new HttpError(res.status === 401 || res.status === 403 ? 401 : 502, `Claude verification failed: ${msg}`);
    }
    return 'Anthropic Claude';
  }

  if (provider === 'openai') {
    const res = await jsonFetch(`${OPENAI_BASE()}/v1/models`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` }
    });
    if (!res.ok) {
      const msg = res.body?.error?.message || `HTTP ${res.status}`;
      throw new HttpError(res.status === 401 || res.status === 403 ? 401 : 502, `OpenAI verification failed: ${msg}`);
    }
    return 'OpenAI ChatGPT';
  }

  // figma
  const res = await jsonFetch(`${FIGMA_BASE()}/v1/me`, {
    method: 'GET',
    headers: { 'X-Figma-Token': apiKey }
  });
  if (!res.ok) {
    const msg = res.body?.err || res.body?.message || `HTTP ${res.status}`;
    throw new HttpError(res.status === 401 || res.status === 403 ? 401 : 502, `Figma verification failed: ${msg}`);
  }
  return res.body?.handle || res.body?.email || 'Figma Account';
};

const callClaudeJSON = async <T>(apiKey: string, systemPrompt: string, userPrompt: string): Promise<T> => {
  const res = await jsonFetch(`${ANTHROPIC_BASE()}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL(),
      max_tokens: 4096,
      temperature: 0.6,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: `${userPrompt}\n\nReturn ONLY a valid JSON object matching the requested schema. Do not wrap in markdown or add prose outside the JSON.`
        }
      ]
    })
  }, 60_000);

  if (!res.ok) {
    const msg = res.body?.error?.message || res.body?.raw || `HTTP ${res.status}`;
    throw new HttpError(res.status === 401 ? 401 : 502, `Claude API error: ${msg}`);
  }
  const text = res.body?.content?.[0]?.text || '';
  try {
    return safeParseJSON<T>(text);
  } catch (err: any) {
    throw new HttpError(502, `Claude returned invalid JSON: ${err?.message || 'parse error'}`);
  }
};

const callOpenAIJSON = async <T>(apiKey: string, systemPrompt: string, userPrompt: string): Promise<T> => {
  const res = await jsonFetch(`${OPENAI_BASE()}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: OPENAI_MODEL(),
      temperature: 0.6,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    })
  }, 60_000);

  if (!res.ok) {
    const msg = res.body?.error?.message || res.body?.raw || `HTTP ${res.status}`;
    throw new HttpError(res.status === 401 ? 401 : 502, `OpenAI API error: ${msg}`);
  }
  const text = res.body?.choices?.[0]?.message?.content || '';
  try {
    return safeParseJSON<T>(text);
  } catch (err: any) {
    throw new HttpError(502, `OpenAI returned invalid JSON: ${err?.message || 'parse error'}`);
  }
};

const extractFigmaFileKey = (input: string): string => {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/figma\.com\/(?:file|design|proto)\/([a-zA-Z0-9]+)/i);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9]{10,64}$/.test(trimmed)) return trimmed;
  throw badRequest('Provide a valid Figma file URL (figma.com/design/…) or file key.');
};

const requireKey = async (brandId: string, provider: PipelineProviderId): Promise<string> => {
  const conn = await getConnection(brandId, provider);
  if (!conn?.accessToken) {
    throw notConnected(PIPELINE_PROVIDERS[provider].label);
  }
  return conn.accessToken;
};

const aspectDimensions = (aspectRatio: string): { width: number; height: number } => {
  if (aspectRatio === '9:16') return { width: 720, height: 1280 };
  if (aspectRatio === '1:1') return { width: 1080, height: 1080 };
  return { width: 1280, height: 720 };
};

/* ------------------------------------------------------------------ */
/* Default Skills Seeding                                              */
/* ------------------------------------------------------------------ */

const STARTER_SKILLS = [
  {
    name: 'App & Web Product Walkthrough',
    category: 'Product Demo',
    description: 'Showcases connected app/web Figma screens with crisp kinetic callouts and a clear value proposition.',
    instructions: 'Open with a 2-second problem hook, transition cleanly into 2-3 key UI screens from Figma with zoomed focus on hero interactions, and end on a bold CTA card.',
    pacingGuide: '4-5 scenes, 3-4 seconds each (total 15-20s). Fast hook, steady screen hold.',
    visualStyle: 'Clean dark-slate or brand-tinted backdrop, floating device/browser frames, high-contrast sans-serif headlines.'
  },
  {
    name: 'Social Reel Hook-Body-CTA',
    category: 'Social Ad',
    description: 'High-retention vertical or square short-form video engineered for Instagram Reels, TikTok, and Shorts.',
    instructions: 'Lead with a pattern-interrupt headline in the first 1.5s, stack 2 proof/feature scenes with kinetic captions, and close with a direct action prompt.',
    pacingGuide: '3-4 punchy scenes, 2.5-4 seconds each (total 10-15s).',
    visualStyle: 'Bold gradients, large kinetic typography, dynamic zoom-in and slide-left transitions.'
  },
  {
    name: 'Feature Launch Spotlight',
    category: 'Announcement',
    description: 'Polished launch announcement pairing brand storytelling with UI component close-ups.',
    instructions: 'Introduce the release name, reveal the flagship UI screen in a centered frame, highlight 2 supporting capabilities, and finish with brand sign-off.',
    pacingGuide: '4 scenes, 3.5-5 seconds each (total 16-20s).',
    visualStyle: 'Editorial minimalism, subtle float-up motion, smooth crossfade transitions.'
  }
];

const skillToPublic = (row: any) => ({
  id: row.id,
  brandId: row.brand_id,
  name: row.name,
  description: row.description || '',
  category: row.category || 'Custom',
  instructions: row.instructions,
  pacingGuide: row.pacing_guide || '',
  visualStyle: row.visual_style || '',
  version: num(row.version, 1),
  iterationNotes: parseJson<string[]>(row.iteration_notes, []),
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

const ensureStarterSkills = async (brandId: string) => {
  await ensureStoreReady();
  const existing = await selectRows<any>('video_skills', 'brand_id = $1', [brandId], 'ORDER BY created_at ASC');
  if (existing.length > 0) return existing;

  const now = timestamp();
  const created: any[] = [];
  for (const s of STARTER_SKILLS) {
    const row = {
      id: randomId('vskill'),
      brand_id: brandId,
      name: s.name,
      description: s.description,
      category: s.category,
      instructions: s.instructions,
      pacing_guide: s.pacingGuide,
      visual_style: s.visualStyle,
      version: '1',
      iteration_notes: stringifyJson([]),
      created_at: now,
      updated_at: now
    };
    await saveRow('video_skills', row);
    created.push(row);
  }
  return created;
};

const pipelineToPublic = (row: any) => ({
  id: row.id,
  brandId: row.brand_id,
  title: row.title || 'Untitled Video Pipeline',
  brief: row.brief || '',
  aspectRatio: row.aspect_ratio || '9:16',
  skillId: row.skill_id || null,
  currentStage: (row.current_stage || 'storyboard') as PipelineStage,
  storyboard: parseJson<any>(row.storyboard, null),
  figmaFileKey: row.figma_file_key || null,
  figmaScreens: parseJson<any[]>(row.figma_screens, []),
  chatgptPrompts: parseJson<any>(row.chatgpt_prompts, null),
  claudeComposition: parseJson<any>(row.claude_composition, null),
  iterations: parseJson<any[]>(row.iterations, []),
  mediaAssetId: row.media_asset_id || null,
  videoUrl: row.video_url || null,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

const loadOwnedPipeline = async (brandId: string, id: string) => {
  await ensureStoreReady();
  const rows = await selectRows<any>('video_pipelines', 'id = $1 AND brand_id = $2', [id, brandId]);
  if (!rows.length) throw notFound('Video pipeline');
  return rows[0];
};

const loadBrandContext = async (brandId: string): Promise<{ name: string; tone: string; industry: string }> => {
  try {
    const rows = await q<any>('SELECT name, brand_tone, industry FROM brands WHERE id = $1', [brandId]);
    if (rows.length) {
      return {
        name: rows[0].name || 'Brand',
        tone: rows[0].brand_tone || 'Modern, clear, and engaging',
        industry: rows[0].industry || 'Technology'
      };
    }
  } catch {
    // Brands table may not be populated in minimal test harnesses
  }
  return { name: 'Brand', tone: 'Modern, clear, and engaging', industry: 'Digital' };
};

/* ------------------------------------------------------------------ */
/* Connection Routes                                                   */
/* ------------------------------------------------------------------ */

router.get('/connections', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const providers = await Promise.all(
    (Object.values(PIPELINE_PROVIDERS)).map(async p => {
      const conn = await getConnection(brandId, p.id).catch(() => null);
      return {
        ...p,
        connected: Boolean(conn?.accessToken),
        connection: conn ? toPublicConnection(conn) : null
      };
    })
  );
  res.json({ providers });
}));

router.post('/connections/:provider', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const userId = currentUserId(req);
  const provider = req.params.provider;
  if (!isPipelineProvider(provider)) throw badRequest(`Unknown pipeline provider: ${provider}`);
  const apiKey = requireParam(req.body?.apiKey, 'apiKey').trim();

  const label = await verifyProviderKey(provider, apiKey);
  const connection = await upsertConnection({
    userId,
    brandId,
    platform: provider,
    externalId: provider,
    name: label,
    accessToken: apiKey,
    metadata: {}
  });

  audit(req, {
    action: 'videopipeline.connect', targetType: 'connection', targetId: connection.id,
    brandId, detail: { provider }
  });

  res.json({ success: true, connection: toPublicConnection(connection) });
}));

router.delete('/connections/:provider', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const provider = req.params.provider;
  if (!isPipelineProvider(provider)) throw badRequest(`Unknown pipeline provider: ${provider}`);
  await deleteConnection(brandId, provider);
  res.json({ success: true });
}));

/* ------------------------------------------------------------------ */
/* Skills Routes                                                       */
/* ------------------------------------------------------------------ */

router.get('/skills', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const rows = await ensureStarterSkills(brandId);
  res.json({ skills: rows.map(skillToPublic) });
}));

router.post('/skills', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  await ensureStoreReady();
  const name = requireParam(req.body?.name, 'name').trim();
  const instructions = requireParam(req.body?.instructions, 'instructions').trim();
  const now = timestamp();

  const row = {
    id: randomId('vskill'),
    brand_id: brandId,
    name,
    description: String(req.body?.description || '').trim(),
    category: String(req.body?.category || 'Custom').trim(),
    instructions,
    pacing_guide: String(req.body?.pacingGuide || '').trim(),
    visual_style: String(req.body?.visualStyle || '').trim(),
    version: '1',
    iteration_notes: stringifyJson([]),
    created_at: now,
    updated_at: now
  };
  await saveRow('video_skills', row);
  res.status(201).json({ skill: skillToPublic(row) });
}));

router.put('/skills/:id', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  await ensureStoreReady();
  const rows = await selectRows<any>('video_skills', 'id = $1 AND brand_id = $2', [req.params.id, brandId]);
  if (!rows.length) throw notFound('Video skill');

  const existing = rows[0];
  const nextVersion = num(existing.version, 1) + 1;
  const updated = {
    ...existing,
    name: req.body?.name !== undefined ? String(req.body.name).trim() : existing.name,
    description: req.body?.description !== undefined ? String(req.body.description).trim() : existing.description,
    category: req.body?.category !== undefined ? String(req.body.category).trim() : existing.category,
    instructions: req.body?.instructions !== undefined ? String(req.body.instructions).trim() : existing.instructions,
    pacing_guide: req.body?.pacingGuide !== undefined ? String(req.body.pacingGuide).trim() : existing.pacing_guide,
    visual_style: req.body?.visualStyle !== undefined ? String(req.body.visualStyle).trim() : existing.visual_style,
    version: String(nextVersion),
    updated_at: timestamp()
  };
  await saveRow('video_skills', updated);
  res.json({ skill: skillToPublic(updated) });
}));

router.delete('/skills/:id', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  await ensureStoreReady();
  const rows = await selectRows<any>('video_skills', 'id = $1 AND brand_id = $2', [req.params.id, brandId]);
  if (!rows.length) throw notFound('Video skill');
  await q('DELETE FROM video_skills WHERE id = $1 AND brand_id = $2', [req.params.id, brandId]);
  res.json({ success: true });
}));

/* ------------------------------------------------------------------ */
/* Pipeline CRUD                                                       */
/* ------------------------------------------------------------------ */

router.get('/pipelines', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  await ensureStoreReady();
  const rows = await selectRows<any>('video_pipelines', 'brand_id = $1', [brandId], 'ORDER BY created_at DESC LIMIT 50');
  res.json({ pipelines: rows.map(pipelineToPublic) });
}));

router.post('/pipelines', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const userId = currentUserId(req);
  await ensureStoreReady();
  const brief = requireParam(req.body?.brief, 'brief').trim();
  const title = String(req.body?.title || brief.slice(0, 60)).trim();
  const aspectRatio = ['9:16', '16:9', '1:1'].includes(req.body?.aspectRatio) ? req.body.aspectRatio : '9:16';
  const skillId = req.body?.skillId ? String(req.body.skillId) : null;
  const now = timestamp();

  const row = {
    id: randomId('vpipe'),
    brand_id: brandId,
    user_id: userId,
    title,
    brief,
    aspect_ratio: aspectRatio,
    skill_id: skillId,
    current_stage: 'storyboard',
    storyboard: null,
    figma_file_key: null,
    figma_screens: stringifyJson([]),
    chatgpt_prompts: null,
    claude_composition: null,
    iterations: stringifyJson([]),
    media_asset_id: null,
    video_url: null,
    created_at: now,
    updated_at: now
  };
  await saveRow('video_pipelines', row);
  res.status(201).json({ pipeline: pipelineToPublic(row) });
}));

router.get('/pipelines/:id', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const row = await loadOwnedPipeline(brandId, req.params.id);
  res.json({ pipeline: pipelineToPublic(row) });
}));

router.delete('/pipelines/:id', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  await loadOwnedPipeline(brandId, req.params.id);
  await q('DELETE FROM video_pipelines WHERE id = $1 AND brand_id = $2', [req.params.id, brandId]);
  res.json({ success: true });
}));

/* ------------------------------------------------------------------ */
/* Stage 1: Claude Storyboard from Skill                               */
/* ------------------------------------------------------------------ */

router.post('/pipelines/:id/storyboard', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const pipeline = await loadOwnedPipeline(brandId, req.params.id);
  const claudeKey = await requireKey(brandId, 'claude');

  const brief = req.body?.brief ? String(req.body.brief).trim() : pipeline.brief;
  const skillId = req.body?.skillId ? String(req.body.skillId) : pipeline.skill_id;
  if (!brief) throw badRequest('A video brief is required for Stage 1.');

  let skill: any = null;
  if (skillId) {
    const sRows = await selectRows<any>('video_skills', 'id = $1 AND brand_id = $2', [skillId, brandId]);
    if (sRows.length) skill = skillToPublic(sRows[0]);
  }
  const brand = await loadBrandContext(brandId);

  const systemPrompt = [
    'You are Claude, a senior video director creating a structured storyboard guided by a Video Skill.',
    `Brand: ${brand.name} (${brand.industry}). Brand tone: ${brand.tone}.`,
    skill
      ? `Active Skill: "${skill.name}" (v${skill.version})\nInstructions: ${skill.instructions}\nPacing: ${skill.pacingGuide}\nVisual Style: ${skill.visualStyle}`
      : 'Use crisp, high-retention social video storytelling.'
  ].join('\n');

  const userPrompt = [
    `Create a 3 to 5 scene storyboard for aspect ratio ${pipeline.aspect_ratio} based on this brief:`,
    brief,
    '',
    'JSON Schema:',
    '{',
    '  "title": "string",',
    '  "hookSummary": "string",',
    '  "totalDurationSeconds": number,',
    '  "scenes": [',
    '    {',
    '      "id": "scene-1",',
    '      "order": 1,',
    '      "title": "string",',
    '      "durationSeconds": number,',
    '      "visualDescription": "string",',
    '      "figmaScreenHint": "what app/web screen or UI component fits this scene",',
    '      "textOverlay": "short punchy on-screen headline (max 7 words)",',
    '      "voiceover": "spoken or caption line",',
    '      "cameraMotion": "zoom_in | zoom_out | pan_left | pan_right | float_up",',
    '      "transition": "fade | slide_left | slide_up | zoom"',
    '    }',
    '  ]',
    '}'
  ].join('\n');

  const storyboard = await callClaudeJSON<any>(claudeKey, systemPrompt, userPrompt);

  const updated = {
    ...pipeline,
    brief,
    skill_id: skillId,
    storyboard: stringifyJson(storyboard),
    current_stage: 'figma',
    updated_at: timestamp()
  };
  await saveRow('video_pipelines', updated);

  res.json({ pipeline: pipelineToPublic(updated), storyboard });
}));

/* ------------------------------------------------------------------ */
/* Stage 2: Figma Screens & Components Access                          */
/* ------------------------------------------------------------------ */

router.post('/figma/inspect', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const figmaKey = await requireKey(brandId, 'figma');
  const fileKey = extractFigmaFileKey(requireParam(req.body?.figmaUrlOrKey, 'figmaUrlOrKey'));

  const fileRes = await jsonFetch(`${FIGMA_BASE()}/v1/files/${encodeURIComponent(fileKey)}?depth=2`, {
    method: 'GET',
    headers: { 'X-Figma-Token': figmaKey }
  });
  if (!fileRes.ok) {
    const msg = fileRes.body?.err || fileRes.body?.message || `HTTP ${fileRes.status}`;
    throw new HttpError(fileRes.status === 403 || fileRes.status === 404 ? fileRes.status : 502, `Figma file error: ${msg}`);
  }

  const fileName = fileRes.body?.name || 'Figma File';
  const pages = Array.isArray(fileRes.body?.document?.children) ? fileRes.body.document.children : [];
  const rawNodes: Array<{ nodeId: string; name: string; pageName: string; type: string; width: number; height: number }> = [];

  for (const page of pages) {
    const children = Array.isArray(page.children) ? page.children : [];
    for (const node of children) {
      if (['FRAME', 'COMPONENT', 'COMPONENT_SET', 'SECTION'].includes(node.type)) {
        rawNodes.push({
          nodeId: node.id,
          name: node.name || 'Screen',
          pageName: page.name || 'Page',
          type: node.type,
          width: Math.round(node.absoluteBoundingBox?.width || 0),
          height: Math.round(node.absoluteBoundingBox?.height || 0)
        });
      }
      if (rawNodes.length >= 30) break;
    }
    if (rawNodes.length >= 30) break;
  }

  let imageMap: Record<string, string> = {};
  if (rawNodes.length > 0) {
    const ids = rawNodes.map(n => n.nodeId).join(',');
    const imgRes = await jsonFetch(
      `${FIGMA_BASE()}/v1/images/${encodeURIComponent(fileKey)}?ids=${encodeURIComponent(ids)}&format=png&scale=2`,
      { method: 'GET', headers: { 'X-Figma-Token': figmaKey } }
    );
    if (imgRes.ok && imgRes.body?.images) {
      imageMap = imgRes.body.images;
    }
  }

  const screens = rawNodes.map(n => ({
    ...n,
    imageUrl: imageMap[n.nodeId] || null
  }));

  res.json({ fileKey, fileName, screens });
}));

router.post('/pipelines/:id/figma-screens', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const pipeline = await loadOwnedPipeline(brandId, req.params.id);
  const screens = Array.isArray(req.body?.screens) ? req.body.screens : [];
  const fileKey = req.body?.fileKey ? String(req.body.fileKey) : pipeline.figma_file_key;

  const updated = {
    ...pipeline,
    figma_file_key: fileKey,
    figma_screens: stringifyJson(screens),
    current_stage: 'prompts',
    updated_at: timestamp()
  };
  await saveRow('video_pipelines', updated);
  res.json({ pipeline: pipelineToPublic(updated) });
}));

/* ------------------------------------------------------------------ */
/* Stage 3: ChatGPT Video Prompting                                    */
/* ------------------------------------------------------------------ */

router.post('/pipelines/:id/prompts', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const pipeline = await loadOwnedPipeline(brandId, req.params.id);
  const openaiKey = await requireKey(brandId, 'openai');

  const storyboard = parseJson<any>(pipeline.storyboard, null);
  if (!storyboard?.scenes?.length) {
    throw badRequest('Complete Stage 1 (Claude Storyboard) before generating Stage 3 prompts.');
  }

  const figmaScreens = parseJson<any[]>(pipeline.figma_screens, []);
  const brand = await loadBrandContext(brandId);

  const systemPrompt = [
    'You are ChatGPT, an expert AI video prompt engineer.',
    `Brand: ${brand.name}. Tone: ${brand.tone}. Aspect ratio: ${pipeline.aspect_ratio}.`,
    'Synthesize vivid, production-ready video and motion-graphics prompts from the Claude storyboard and connected Figma screens.'
  ].join('\n');

  const userPrompt = [
    `Storyboard:\n${JSON.stringify(storyboard, null, 2)}`,
    `Connected Figma Screens:\n${JSON.stringify(figmaScreens.map(s => ({ name: s.name, pageName: s.pageName, sceneId: s.sceneId || null })), null, 2)}`,
    '',
    'Return ONLY a JSON object matching:',
    '{',
    '  "masterPrompt": "unified creative direction prompt",',
    '  "colorPalette": ["#hex1", "#hex2", "#hex3"],',
    '  "typographyStyle": "string",',
    '  "scenePrompts": [',
    '    {',
    '      "sceneId": "scene-1",',
    '      "prompt": "detailed visual & motion prompt for this scene",',
    '      "motionCue": "specific camera & UI animation cue",',
    '      "overlayTiming": "e.g. 0.3s fade in headline, 0.8s slide subtext"',
    '    }',
    '  ]',
    '}'
  ].join('\n');

  const chatgptPrompts = await callOpenAIJSON<any>(openaiKey, systemPrompt, userPrompt);

  const updated = {
    ...pipeline,
    chatgpt_prompts: stringifyJson(chatgptPrompts),
    current_stage: 'render',
    updated_at: timestamp()
  };
  await saveRow('video_pipelines', updated);

  res.json({ pipeline: pipelineToPublic(updated), chatgptPrompts });
}));

/* ------------------------------------------------------------------ */
/* Stage 4: Claude Video Generation & Skill Iteration                  */
/* ------------------------------------------------------------------ */

router.post('/pipelines/:id/generate-video', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const pipeline = await loadOwnedPipeline(brandId, req.params.id);
  const claudeKey = await requireKey(brandId, 'claude');

  const storyboard = parseJson<any>(pipeline.storyboard, null);
  const chatgptPrompts = parseJson<any>(pipeline.chatgpt_prompts, null);
  const figmaScreens = parseJson<any[]>(pipeline.figma_screens, []);
  if (!storyboard?.scenes?.length) throw badRequest('Complete Stage 1 Storyboard first.');

  let skill: any = null;
  if (pipeline.skill_id) {
    const sRows = await selectRows<any>('video_skills', 'id = $1 AND brand_id = $2', [pipeline.skill_id, brandId]);
    if (sRows.length) skill = skillToPublic(sRows[0]);
  }

  const dims = aspectDimensions(pipeline.aspect_ratio);

  const systemPrompt = [
    'You are Claude, acting as both the Motion Graphics Video Compiler and Skill Architect.',
    'Generate a deterministic frame-accurate video composition spec that renders the storyboard, ChatGPT prompts, and Figma UI screens into an animated video.',
    skill ? `Skill "${skill.name}" (v${skill.version}): ${skill.instructions}` : ''
  ].filter(Boolean).join('\n');

  const userPrompt = [
    `Dimensions: ${dims.width}x${dims.height} at 30fps.`,
    `Storyboard: ${JSON.stringify(storyboard)}`,
    `ChatGPT Prompts: ${JSON.stringify(chatgptPrompts || {})}`,
    `Mapped Figma Screens: ${JSON.stringify(figmaScreens.map(s => ({ name: s.name, sceneId: s.sceneId || null, imageUrl: s.imageUrl || null })))}`,
    '',
    'Return ONLY a JSON object matching:',
    '{',
    `  "width": ${dims.width},`,
    `  "height": ${dims.height},`,
    '  "fps": 30,',
    '  "totalDurationSeconds": number,',
    '  "scenes": [',
    '    {',
    '      "sceneId": "scene-1",',
    '      "durationSeconds": number,',
    '      "layout": "device_frame | browser_frame | full_bleed | split_card | kinetic_title",',
    '      "headline": "short bold title",',
    '      "subtext": "supporting caption",',
    '      "badge": "optional short pill label",',
    '      "bgGradient": ["#0f172a", "#1e1b4b"],',
    '      "accentColor": "#6366f1",',
    '      "screenImageUrl": "exact imageUrl from Mapped Figma Screens if matched, else null",',
    '      "motion": "zoom_in | zoom_out | pan_left | pan_right | float_up",',
    '      "transition": "fade | slide_left | slide_up | zoom"',
    '    }',
    '  ]',
    '}'
  ].join('\n');

  const composition = await callClaudeJSON<any>(claudeKey, systemPrompt, userPrompt);

  // Ensure any mapped Figma screen URLs are preserved cleanly
  if (Array.isArray(composition?.scenes)) {
    composition.width = dims.width;
    composition.height = dims.height;
    composition.fps = 30;
    composition.scenes = composition.scenes.map((sc: any, idx: number) => {
      const matched = figmaScreens.find(f => f.sceneId === sc.sceneId) || figmaScreens[idx] || null;
      return {
        ...sc,
        screenImageUrl: sc.screenImageUrl || matched?.imageUrl || null
      };
    });
  }

  const updated = {
    ...pipeline,
    claude_composition: stringifyJson(composition),
    current_stage: 'render',
    updated_at: timestamp()
  };
  await saveRow('video_pipelines', updated);

  res.json({ pipeline: pipelineToPublic(updated), composition });
}));

router.post('/pipelines/:id/attach-render', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const pipeline = await loadOwnedPipeline(brandId, req.params.id);
  const videoUrl = requireParam(req.body?.videoUrl, 'videoUrl').trim();
  const mediaAssetId = req.body?.mediaAssetId ? String(req.body.mediaAssetId) : null;

  const updated = {
    ...pipeline,
    video_url: videoUrl,
    media_asset_id: mediaAssetId,
    updated_at: timestamp()
  };
  await saveRow('video_pipelines', updated);
  res.json({ pipeline: pipelineToPublic(updated) });
}));

router.post('/pipelines/:id/iterate', asyncHandler(async (req: Request, res: Response) => {
  const brandId = await requireOwnedBrand(req);
  const pipeline = await loadOwnedPipeline(brandId, req.params.id);
  const claudeKey = await requireKey(brandId, 'claude');
  const feedback = requireParam(req.body?.feedback, 'feedback').trim();
  const applyToSkill = req.body?.applyToSkill !== false;

  const currentComp = parseJson<any>(pipeline.claude_composition, null);
  if (!currentComp) throw badRequest('Generate the Stage 4 video first before iterating.');

  let skillRow: any = null;
  if (pipeline.skill_id) {
    const sRows = await selectRows<any>('video_skills', 'id = $1 AND brand_id = $2', [pipeline.skill_id, brandId]);
    if (sRows.length) skillRow = sRows[0];
  }

  const systemPrompt = [
    'You are Claude. The user is iterating on a generated video.',
    '1. Refine the video composition JSON according to their feedback.',
    '2. Evolve the Video Skill rules so future videos automatically incorporate this preference.'
  ].join('\n');

  const userPrompt = [
    `User Iteration Feedback: "${feedback}"`,
    `Current Video Composition:\n${JSON.stringify(currentComp)}`,
    skillRow
      ? `Current Skill "${skillRow.name}" (v${skillRow.version}):\nInstructions: ${skillRow.instructions}\nPacing: ${skillRow.pacing_guide}\nVisual Style: ${skillRow.visual_style}`
      : 'No linked skill.',
    '',
    'Return ONLY a JSON object:',
    '{',
    '  "updatedComposition": { ...same composition schema with feedback applied... },',
    '  "skillUpdate": {',
    '    "reasoning": "what changed and why",',
    '    "updatedInstructions": "refined skill instructions",',
    '    "updatedPacingGuide": "refined pacing guide",',
    '    "updatedVisualStyle": "refined visual style",',
    '    "iterationNote": "concise 1-line changelog note"',
    '  }',
    '}'
  ].join('\n');

  const result = await callClaudeJSON<any>(claudeKey, systemPrompt, userPrompt);
  const updatedComposition = result?.updatedComposition || currentComp;
  const skillUpdate = result?.skillUpdate || null;

  const iterations = parseJson<any[]>(pipeline.iterations, []);
  iterations.push({
    id: randomId('iter'),
    feedback,
    reasoning: skillUpdate?.reasoning || 'Composition updated',
    appliedToSkill: Boolean(applyToSkill && skillRow && skillUpdate),
    createdAt: timestamp()
  });

  const updatedPipeline = {
    ...pipeline,
    claude_composition: stringifyJson(updatedComposition),
    iterations: stringifyJson(iterations),
    updated_at: timestamp()
  };
  await saveRow('video_pipelines', updatedPipeline);

  let updatedSkill: any = null;
  if (applyToSkill && skillRow && skillUpdate) {
    const notes = parseJson<string[]>(skillRow.iteration_notes, []);
    if (skillUpdate.iterationNote) notes.push(`v${num(skillRow.version, 1) + 1}: ${skillUpdate.iterationNote}`);
    const nextSkill = {
      ...skillRow,
      instructions: skillUpdate.updatedInstructions || skillRow.instructions,
      pacing_guide: skillUpdate.updatedPacingGuide || skillRow.pacing_guide,
      visual_style: skillUpdate.updatedVisualStyle || skillRow.visual_style,
      version: String(num(skillRow.version, 1) + 1),
      iteration_notes: stringifyJson(notes.slice(-20)),
      updated_at: timestamp()
    };
    await saveRow('video_skills', nextSkill);
    updatedSkill = skillToPublic(nextSkill);
  }

  res.json({
    pipeline: pipelineToPublic(updatedPipeline),
    composition: updatedComposition,
    skillUpdate,
    updatedSkill
  });
}));

export default router;
