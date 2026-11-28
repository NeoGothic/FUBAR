import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GEMINI_MODEL,
  filterGenerateContentModels,
  isModelNotFoundError,
  normalizeModelId,
  pickBestFlashModel,
} from './geminiModels';

test('DEFAULT_GEMINI_MODEL is gemini-3.8-flash', () => {
  assert.equal(DEFAULT_GEMINI_MODEL, 'gemini-3.8-flash');
});

test('normalizeModelId removes models/ prefix and trims whitespace', () => {
  assert.equal(normalizeModelId('models/gemini-3.8-flash'), 'gemini-3.8-flash');
  assert.equal(normalizeModelId('  gemini-3.8-flash  '), 'gemini-3.8-flash');
});

test('filterGenerateContentModels retains only models supporting generateContent', () => {
  const models = filterGenerateContentModels([
    {
      name: 'models/gemini-3.8-flash',
      displayName: 'Gemini 3.8 Flash',
      supportedGenerationMethods: ['generateContent', 'countTokens'],
    },
    {
      name: 'models/text-embedding-004',
      displayName: 'Text Embedding',
      supportedGenerationMethods: ['embedContent'],
    },
    {
      name: 'models/gemini-3.8-flash-tts',
      displayName: 'Gemini 3.8 Flash TTS',
      supportedGenerationMethods: ['generateContent'],
    },
  ]);

  assert.equal(models.length, 2);
  assert.equal(models[0].id, 'gemini-3.8-flash');
  assert.equal(models[1].id, 'gemini-3.8-flash-tts');
});

test('pickBestFlashModel prefers gemini-3.8-flash when available', () => {
  const models = filterGenerateContentModels([
    { name: 'models/gemini-3.1-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.0-flash', supportedGenerationMethods: ['generateContent'] },
  ]);

  assert.equal(pickBestFlashModel(models, 'gemini-3.8-flash'), 'gemini-3.8-flash');
});

test('pickBestFlashModel falls back to newest non-specialized flash model when gemini-3.8-flash is unavailable', () => {
  const models = filterGenerateContentModels([
    { name: 'models/gemini-3.0-flash-preview', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash-tts', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.1-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.5-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.5-flash-image', supportedGenerationMethods: ['generateContent'] },
  ]);

  assert.equal(pickBestFlashModel(models, 'gemini-3.8-flash'), 'gemini-3.5-flash');
});

test('pickBestFlashModel honours explicit custom preferred model if present in available list', () => {
  const models = filterGenerateContentModels([
    { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-4-hydrogen', supportedGenerationMethods: ['generateContent'] },
  ]);

  assert.equal(pickBestFlashModel(models, 'gemini-4-hydrogen'), 'gemini-4-hydrogen');
});

test('isModelNotFoundError detects 404 and NOT_FOUND messages', () => {
  assert.equal(
    isModelNotFoundError(new Error('404 NOT_FOUND: models/gemini-3.8-flash is not found')),
    true
  );
  assert.equal(
    isModelNotFoundError(new Error('Model is not supported for generateContent')),
    true
  );
  assert.equal(isModelNotFoundError(new Error('403 PERMISSION_DENIED: API key invalid')), false);
});
