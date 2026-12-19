/**
 * Text calls must use the Gemini 3 Flash id, gemini-3-flash-preview.
 *
 * The bare name gemini-3-flash 404s. Newer Flash, Pro, and Lite ids are
 * remapped to gemini-3-flash-preview before the request.
 */
import { describe, it, expect } from 'vitest';
import { generateGeminiWithRetry, msUntilGeminiSlot } from '../src/services/geminiRetry';

const quota = () => {
  const err = new Error(JSON.stringify({
    error: {
      code: 429,
      message: 'You exceeded your current quota, please check your plan and billing details.',
      status: 'RESOURCE_EXHAUSTED'
    }
  }));
  (err as any).status = 429;
  return err;
};

const notFound = () => {
  const err = new Error(JSON.stringify({
    error: {
      code: 404,
      message: 'This model models/gemini-2.5-flash is no longer available to new users.',
      status: 'NOT_FOUND'
    }
  }));
  (err as any).status = 404;
  return err;
};

const fakeClient = (impl: (model: string) => Promise<unknown> | unknown) => {
  const calls: string[] = [];
  const ai = {
    models: {
      generateContent: async (req: { model: string }) => {
        calls.push(req.model);
        return impl(req.model);
      }
    }
  };
  return { ai: ai as any, calls };
};

describe('free-tier pacing', () => {
  it('waits until the oldest call leaves the one-minute window after 4 requests', () => {
    const now = 120_000;
    const calls = [now - 50_000, now - 40_000, now - 30_000, now - 10_000];
    expect(msUntilGeminiSlot(calls, now)).toBe(10_250);
    expect(msUntilGeminiSlot(calls.slice(0, 3), now)).toBe(0);
  });
});

describe('generateGeminiWithRetry', () => {
  it('sends trend search to gemini-3-flash-preview and not to lite', async () => {
    const { ai, calls } = fakeClient(async () => ({ text: '[{"title":"Topic"}]' }));

    const response = await generateGeminiWithRetry({
      ai,
      model: 'gemini-3-flash-preview',
      contents: 'identify 5 current trending topics',
      config: { tools: [{ googleSearch: {} }] }
    });

    expect(response.text).toContain('Topic');
    expect(calls).toEqual(['gemini-3-flash-preview']);
    expect(calls).not.toContain('gemini-3-flash');
    expect(calls).not.toContain('gemini-3.5-flash-lite');
  });

  it.each([
    'gemini-3-flash',
    'gemini-3.8-flash',
    'gemini-3-pro',
    'gemini-3.1-pro',
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash',
    'gemini-1.5-flash'
  ])('replaces %s with gemini-3-flash-preview before the request', async (model) => {
    const { ai, calls } = fakeClient(async () => ({ text: 'ok' }));

    await generateGeminiWithRetry({ ai, model, contents: 'hello' });

    expect(calls).toEqual(['gemini-3-flash-preview']);
  });

  it('leaves an image model id unchanged', async () => {
    const { ai, calls } = fakeClient(async () => ({ text: 'ok' }));

    await generateGeminiWithRetry({ ai, model: 'gemini-3.1-flash-image', contents: 'draw' });

    expect(calls).toEqual(['gemini-3.1-flash-image']);
  });

  it('tries gemini-3-flash-preview once when some other id is missing or out of quota', async () => {
    const { ai, calls } = fakeClient(async (model) => {
      if (model === 'gemini-3-flash-preview') return { text: '{"valueProposition":"Clear offer"}' };
      throw notFound();
    });

    const response = await generateGeminiWithRetry({
      ai,
      model: 'gemini-custom-text',
      contents: 'Return ONLY valid JSON.'
    });

    expect(response.text).toContain('Clear offer');
    expect(calls).toEqual(['gemini-custom-text', 'gemini-3-flash-preview']);
  });

  it('retries a search-grounded quota error once without Google Search', async () => {
    const calls: { model: string; tools?: unknown }[] = [];
    const ai = {
      models: {
        generateContent: async (req: { model: string; config?: { tools?: unknown } }) => {
          calls.push({ model: req.model, tools: req.config?.tools });
          if (req.config?.tools) throw quota();
          return { text: '[{"title":"Topic"}]' };
        }
      }
    };

    const response = await generateGeminiWithRetry({
      ai: ai as any,
      model: 'gemini-3-flash-preview',
      contents: 'identify 5 current trending topics',
      config: { tools: [{ googleSearch: {} }] }
    });

    expect(response.text).toContain('Topic');
    expect(calls).toEqual([
      { model: 'gemini-3-flash-preview', tools: [{ googleSearch: {} }] },
      { model: 'gemini-3-flash-preview', tools: undefined }
    ]);
  });

  it('stops on the first quota error from gemini-3-flash-preview', async () => {
    const { ai, calls } = fakeClient(async () => { throw quota(); });

    await expect(generateGeminiWithRetry({
      ai,
      model: 'gemini-3-flash',
      contents: 'identify 5 current trending topics'
    })).rejects.toThrow(/Gemini is over its current quota/);
    expect(calls).toEqual(['gemini-3-flash-preview']);
  });

  it('retries a demand spike and does not switch models when the next attempt works', async () => {
    let attempts = 0;
    const { ai, calls } = fakeClient(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('503 UNAVAILABLE high demand');
      return { text: 'ok' };
    });

    const response = await generateGeminiWithRetry({
      ai,
      model: 'gemini-3-flash-preview',
      contents: 'hello'
    });

    expect(response.text).toBe('ok');
    expect(calls).toEqual(['gemini-3-flash-preview', 'gemini-3-flash-preview']);
  });

  it('still throws a non-model error without trying another id', async () => {
    const { ai, calls } = fakeClient(async () => {
      throw new Error('400 INVALID_ARGUMENT The API key is invalid.');
    });

    await expect(generateGeminiWithRetry({
      ai,
      model: 'gemini-3-flash-preview',
      contents: 'hello'
    })).rejects.toThrow(/API key is invalid/);
    expect(calls).toEqual(['gemini-3-flash-preview']);
  });
});
