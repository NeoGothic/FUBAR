import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackModelChain,
  buildModelDropdownOptions,
  DEFAULT_GEMINI_MODEL,
  executeWithRetryAndFallback,
  filterGenerateContentModels,
  isRetryableGenerationError,
  normalizeModelId,
  pickBestFlashModel,
} from './geminiModels';

test('DEFAULT_GEMINI_MODEL is gemini-3.5-flash-lite', () => {
  assert.equal(DEFAULT_GEMINI_MODEL, 'gemini-3.5-flash-lite');
});

test('normalizeModelId removes models/ prefix and trims whitespace', () => {
  assert.equal(normalizeModelId('models/gemini-3.5-flash-lite'), 'gemini-3.5-flash-lite');
  assert.equal(normalizeModelId('  gemini-4-hydrogen  '), 'gemini-4-hydrogen');
});

test('filterGenerateContentModels retains text generateContent models and excludes image, TTS, embedding, live, and video models', () => {
  const models = filterGenerateContentModels([
    {
      name: 'models/gemini-3.8-flash',
      displayName: 'Gemini 3.8 Flash',
      supportedGenerationMethods: ['generateContent', 'countTokens'],
    },
    {
      name: 'models/gemini-3.5-flash-lite',
      displayName: 'Gemini 3.5 Flash Lite',
      supportedGenerationMethods: ['generateContent'],
    },
    {
      name: 'models/gemini-4-hydrogen',
      displayName: 'Gemini 4 Hydrogen',
      supportedGenerationMethods: ['generateContent'],
    },
    {
      name: 'models/gemini-3.1-pro-preview',
      displayName: 'Gemini 3.1 Pro Preview',
      supportedGenerationMethods: ['generateContent'],
    },
    {
      name: 'models/text-embedding-004',
      displayName: 'Text Embedding',
      supportedGenerationMethods: ['embedContent'],
    },
    {
      name: 'models/gemini-embedding-001',
      displayName: 'Gemini Embedding',
      supportedGenerationMethods: ['generateContent'],
    },
    {
      name: 'models/gemini-3.8-flash-tts',
      displayName: 'Gemini 3.8 Flash TTS',
      supportedGenerationMethods: ['generateContent'],
    },
    {
      name: 'models/gemini-3.5-flash-image',
      displayName: 'Gemini 3.5 Flash Image',
      supportedGenerationMethods: ['generateContent'],
    },
    {
      name: 'models/gemini-3.5-flash-live',
      displayName: 'Gemini 3.5 Flash Live',
      supportedGenerationMethods: ['generateContent'],
    },
    {
      name: 'models/veo-3.0-generate-001',
      displayName: 'Veo Video Generation',
      supportedGenerationMethods: ['generateContent'],
    },
  ]);

  assert.deepEqual(
    models.map((m) => m.id),
    ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-3.1-pro-preview']
  );
});

test('pickBestFlashModel prefers user selection when available, else gemini-3.5-flash-lite', () => {
  const models = filterGenerateContentModels([
    { name: 'models/gemini-3.1-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-4-neon', supportedGenerationMethods: ['generateContent'] },
  ]);

  assert.equal(pickBestFlashModel(models, 'gemini-3.5-flash-lite'), 'gemini-3.5-flash-lite');
  assert.equal(pickBestFlashModel(models, 'gemini-4-neon'), 'gemini-4-neon');
  assert.equal(pickBestFlashModel(models, 'nonexistent-model'), 'gemini-3.5-flash-lite');
});

test('buildFallbackModelChain follows gemini-3.5-flash-lite -> gemini-3.1-flash-lite -> gemini-3.6-flash -> gemini-3.8-flash then remaining account models', () => {
  const accountModels = filterGenerateContentModels([
    { name: 'models/gemini-4-hydrogen', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.6-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.1-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
  ]);

  assert.deepEqual(buildFallbackModelChain('gemini-3.8-flash', accountModels), [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.6-flash',
    'gemini-4-hydrogen',
  ]);
});

test('buildModelDropdownOptions always includes default and custom selected model without duplicates', () => {
  const options = buildModelDropdownOptions(
    [{ id: 'gemini-3.1-flash-lite', displayName: 'Gemini 3.1 Flash Lite' }],
    'gemini-custom-test'
  );
  assert.deepEqual(
    options.map((o) => o.id),
    ['gemini-custom-test', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']
  );
});

test('isRetryableGenerationError detects 503, 429, and 404 but rejects 403 auth errors', () => {
  assert.equal(isRetryableGenerationError(new Error('503 UNAVAILABLE: high demand')), true);
  assert.equal(isRetryableGenerationError(new Error('429 RESOURCE_EXHAUSTED: quota exceeded')), true);
  assert.equal(isRetryableGenerationError(new Error('404 NOT_FOUND: model not found')), true);
  assert.equal(isRetryableGenerationError(new Error('403 PERMISSION_DENIED: API key invalid')), false);
});

test('executeWithRetryAndFallback retries primary once after 1500ms then falls back through available models', async () => {
  const calls: string[] = [];
  const sleeps: number[] = [];

  const availableModels = filterGenerateContentModels([
    { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.1-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
  ]);

  const outcome = await executeWithRetryAndFallback({
    primaryModel: 'gemini-3.8-flash',
    availableModels,
    retryDelayMs: 1500,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    invoke: async (modelId) => {
      calls.push(modelId);
      if (modelId === 'gemini-3.8-flash') {
        throw new Error('503 UNAVAILABLE: model overloaded');
      }
      if (modelId === 'gemini-3.5-flash-lite') {
        throw new Error('429 RESOURCE_EXHAUSTED: rate limited');
      }
      return `ok-from-${modelId}`;
    },
  });

  assert.deepEqual(sleeps, [1500]);
  assert.deepEqual(calls, [
    'gemini-3.8-flash',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
  ]);
  assert.equal(outcome.result, 'ok-from-gemini-3.1-flash-lite');
  assert.equal(outcome.modelUsed, 'gemini-3.1-flash-lite');
  assert.equal(outcome.usedFallback, true);
  assert.equal(outcome.retriedPrimary, true);
});
