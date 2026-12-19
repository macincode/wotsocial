import { GoogleGenAI } from "@google/genai";

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Gemini 3 Flash id for text calls.
 * The bare `gemini-3-flash` name 404s. Newer Flash, Pro, Lite, and retired
 * ids are remapped here before the request.
 */
const FLASH_MODEL = 'gemini-3-flash-preview';

const QUOTA_MESSAGE =
  'Gemini is over its current quota for this API key. Wait for it to reset, or check billing in Google AI Studio, then try once.';

const errorText = (err: any) => String(err?.message || '') + JSON.stringify(err || '');

/** Image and Veo ids are not text calls. Leave them unchanged. */
const isImageOrVideo = (model: string) => /image|veo|video/i.test(model);

/**
 * These text ids are not Gemini 3 Flash. Bare Flash, 3.8 Flash, Pro, Lite,
 * and the retired 2.5 and 1.5 ids are remapped before the request.
 */
const replaceWithFlash = (model: string) => {
  if (!model || model === FLASH_MODEL || isImageOrVideo(model)) return false;
  return (
    model === 'gemini-3-flash' ||
    model === 'gemini-3.8-flash' ||
    model.startsWith('gemini-3-pro') ||
    model.startsWith('gemini-3.1-pro') ||
    model.startsWith('gemini-3.5-flash-lite') ||
    model.startsWith('gemini-2.5') ||
    model.startsWith('gemini-1.5')
  );
};

const modelsToTry = (requested: string): string[] => {
  if (isImageOrVideo(requested)) return [requested];
  if (requested === FLASH_MODEL || replaceWithFlash(requested)) return [FLASH_MODEL];
  return Array.from(new Set([requested, FLASH_MODEL]));
};

/** 404 / NOT_FOUND means this model id is dead for this key. Try the next id. */
const isModelUnavailable = (errStr: string) =>
  errStr.includes('404') || errStr.includes('NOT_FOUND') || errStr.includes('no longer available');

/** Daily or per-minute quota. Not a brief traffic spike. */
const isQuota = (errStr: string) =>
  errStr.includes('429') ||
  errStr.includes('RESOURCE_EXHAUSTED') ||
  errStr.includes('exceeded your current quota') ||
  errStr.includes('Too Many Requests');

/** 503 / high demand can clear. Retry these, not quota errors. */
const isDemandSpike = (errStr: string) =>
  errStr.includes('503') || errStr.includes('high demand') || errStr.includes('UNAVAILABLE');

/** Stay under the free-tier cap of 5 requests per minute. One slot is left spare. */
const CALLS_PER_MINUTE = 4;
const WINDOW_MS = 60_000;
const recentCalls: number[] = [];

export function msUntilGeminiSlot(callTimes: number[], now: number, limit = CALLS_PER_MINUTE, windowMs = WINDOW_MS): number {
  const recent = callTimes.filter(t => now - t < windowMs).sort((a, b) => a - b);
  if (recent.length < limit) return 0;
  return windowMs - (now - recent[0]) + 250;
}

const pacingDisabled = () => typeof process !== 'undefined' && Boolean(process.env?.VITEST);

async function acquireGeminiSlot() {
  if (pacingDisabled()) return;
  let wait = msUntilGeminiSlot(recentCalls, Date.now());
  while (wait > 0) {
    console.warn(`[Gemini Retry] Waiting ${Math.ceil(wait / 1000)}s so this run stays under 5 Gemini requests per minute.`);
    await delay(wait);
    const now = Date.now();
    while (recentCalls.length && now - recentCalls[0] >= WINDOW_MS) recentCalls.shift();
    wait = msUntilGeminiSlot(recentCalls, now);
  }
  recentCalls.push(Date.now());
}

export async function generateGeminiWithRetry(params: {
  ai: GoogleGenAI;
  model: string;
  contents: string;
  config?: any;
}): Promise<any> {
  const candidateModels = modelsToTry(params.model);
  let lastError: any = null;

  for (const modelToTry of candidateModels) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await acquireGeminiSlot();
        const response = await params.ai.models.generateContent({
          model: modelToTry,
          contents: params.contents,
          config: params.config
        });
        return response;
      } catch (err: any) {
        lastError = err;
        const errStr = errorText(err);

        if (modelToTry === FLASH_MODEL && isQuota(errStr)) {
          // Google Search grounding has its own quota. A 429 there
          // does not mean the Gemini Flash text row is used up.
          const tools = params.config?.tools;
          if (Array.isArray(tools) && tools.length > 0) {
            const { tools: _tools, ...rest } = params.config;
            console.warn(`[Gemini Retry] Search grounding hit a quota limit. Retrying ${modelToTry} without Google Search.`);
            try {
              await acquireGeminiSlot();
              return await params.ai.models.generateContent({
                model: modelToTry,
                contents: params.contents,
                config: rest
              });
            } catch (retryErr: any) {
              if (isQuota(errorText(retryErr))) throw new Error(QUOTA_MESSAGE);
              throw retryErr;
            }
          }
          throw new Error(QUOTA_MESSAGE);
        }

        if (isModelUnavailable(errStr) || isQuota(errStr)) {
          if (isImageOrVideo(modelToTry) || modelToTry === FLASH_MODEL) throw err;
          console.warn(`[Gemini Retry] Model '${modelToTry}' is unavailable. Trying ${FLASH_MODEL}.`);
          break;
        }

        if (isDemandSpike(errStr) && attempt < 3) {
          console.warn(`[Gemini Retry] Model '${modelToTry}' attempt ${attempt}/3 hit a demand spike. Retrying in ${attempt * 1500}ms...`);
          await delay(attempt * 1500);
          continue;
        }

        if (isDemandSpike(errStr)) {
          console.warn(`[Gemini Retry] Model '${modelToTry}' stayed unavailable after 3 attempts. Trying the next model.`);
          break;
        }

        throw err;
      }
    }
  }

  throw lastError;
}
