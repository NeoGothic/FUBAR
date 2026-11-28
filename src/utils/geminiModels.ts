import type { GeminiModelOption } from '../types';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

/**
 * Ordered automatic fallback sequence for CV/Cover Letter audit & generation
 * when the selected model encounters 503 UNAVAILABLE, 429 RESOURCE_EXHAUSTED, or 404 NOT_FOUND.
 */
export const FALLBACK_MODEL_PRIORITY = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
] as const;

export const RECOMMENDED_DISPLAY_ORDER = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-3.1-pro-preview',
] as const;

export interface RawGoogleModelEntry {
  name?: string;
  displayName?: string;
  description?: string;
  supportedGenerationMethods?: string[];
}

export interface RetryAndFallbackResult<T> {
  result: T;
  modelUsed: string;
  usedFallback: boolean;
  retriedPrimary: boolean;
  failedModels: string[];
}

/**
 * Strips any leading "models/" prefix and trims whitespace.
 */
export function normalizeModelId(raw: string): string {
  return raw.trim().replace(/^models\//i, '');
}

/**
 * Parses a numeric version tuple from a Gemini model ID for recency sorting.
 * Example: "gemini-3.5-flash-lite" -> [3, 5], "gemini-4-hydrogen" -> [4, 0].
 */
export function extractGeminiVersion(modelId: string): [number, number] {
  const match = modelId.toLowerCase().match(/gemini-(\d+)(?:\.(\d+))?/);
  if (!match) return [0, 0];
  return [Number(match[1]) || 0, Number(match[2]) || 0];
}

/**
 * Excludes image, TTS, embedding, live-only, audio-only, and video models
 * so only text/multimodal document generation models appear in the selector.
 */
export function isExcludedNonTextModel(
  modelId: string,
  displayName = '',
  description = ''
): boolean {
  const combinedId = modelId.toLowerCase();
  const combinedLabel = `${modelId} ${displayName}`.toLowerCase();
  const combinedDesc = description.toLowerCase();

  return (
    combinedId.includes('image') ||
    combinedId.includes('imagen') ||
    combinedId.includes('tts') ||
    combinedId.includes('audio') ||
    combinedId.includes('live') ||
    combinedId.includes('embed') ||
    combinedId.includes('veo') ||
    combinedId.includes('video') ||
    combinedId.includes('lyria') ||
    combinedId.includes('transcribe') ||
    combinedId.includes('aqa') ||
    combinedId.includes('robotics') ||
    combinedId.includes('computer-use') ||
    combinedId.includes('banana') ||
    combinedLabel.includes('text-to-speech') ||
    combinedLabel.includes('image generation') ||
    combinedLabel.includes('video generation') ||
    combinedDesc.includes('live api only') ||
    combinedDesc.includes('bidi live')
  );
}

/**
 * Extracts text-capable models from Google's `/v1beta/models` response that support
 * `generateContent`, excluding image, TTS, embedding, live-only, and video models.
 */
export function filterGenerateContentModels(
  rawModels: RawGoogleModelEntry[]
): GeminiModelOption[] {
  const seen = new Set<string>();
  const results: GeminiModelOption[] = [];

  for (const entry of rawModels) {
    if (!entry.name) continue;
    const methods = entry.supportedGenerationMethods ?? [];
    if (!methods.includes('generateContent')) continue;

    const id = normalizeModelId(entry.name);
    if (!id || seen.has(id)) continue;

    const displayName = entry.displayName?.trim() || id;
    const description = entry.description?.trim() || '';

    if (isExcludedNonTextModel(id, displayName, description)) {
      continue;
    }

    seen.add(id);
    results.push({
      id,
      displayName,
      description,
    });
  }

  return sortGeminiModelsForDisplay(results);
}

/**
 * Sorts discovered models so reliable free-tier defaults appear first, followed by
 * well-known Flash/Pro/4-series models and remaining models by descending version.
 */
export function sortGeminiModelsForDisplay(
  models: GeminiModelOption[]
): GeminiModelOption[] {
  const orderMap = new Map<string, number>(
    RECOMMENDED_DISPLAY_ORDER.map((id, idx) => [id, idx])
  );

  return [...models].sort((a, b) => {
    const aRank = orderMap.get(a.id.toLowerCase());
    const bRank = orderMap.get(b.id.toLowerCase());

    if (aRank !== undefined && bRank !== undefined) return aRank - bRank;
    if (aRank !== undefined) return -1;
    if (bRank !== undefined) return 1;

    const [aMaj, aMin] = extractGeminiVersion(a.id);
    const [bMaj, bMin] = extractGeminiVersion(b.id);
    if (bMaj !== aMaj) return bMaj - aMaj;
    if (bMin !== aMin) return bMin - aMin;

    return a.id.localeCompare(b.id);
  });
}

/**
 * Builds dropdown options ensuring `gemini-3.5-flash-lite` (default) and any currently
 * selected/custom model are always present without duplicates.
 */
export function buildModelDropdownOptions(
  availableModels: GeminiModelOption[],
  selectedModel: string = DEFAULT_GEMINI_MODEL
): GeminiModelOption[] {
  const normalizedSelected = normalizeModelId(selectedModel) || DEFAULT_GEMINI_MODEL;
  const options: GeminiModelOption[] = [...availableModels];
  const seen = new Set<string>(options.map((m) => m.id));

  if (!seen.has(DEFAULT_GEMINI_MODEL)) {
    options.unshift({
      id: DEFAULT_GEMINI_MODEL,
      displayName: 'Gemini 3.5 Flash Lite (Free Tier Default)',
    });
    seen.add(DEFAULT_GEMINI_MODEL);
  }

  if (normalizedSelected && !seen.has(normalizedSelected)) {
    options.unshift({
      id: normalizedSelected,
      displayName: `${normalizedSelected} (Custom)`,
    });
  }

  return options;
}

/**
 * Resolves the active model for a discovered `/v1beta/models` list without calling inference:
 * 1. Exact match for `preferredModel` if present in `availableModels`.
 * 2. Exact match for `DEFAULT_GEMINI_MODEL` (`gemini-3.5-flash-lite`) if available.
 * 3. First match from `FALLBACK_MODEL_PRIORITY`.
 * 4. First available model in `availableModels`, or `preferredModel` / `DEFAULT_GEMINI_MODEL`.
 */
export function pickBestFlashModel(
  availableModels: GeminiModelOption[],
  preferredModel: string = DEFAULT_GEMINI_MODEL
): string {
  const preferred = normalizeModelId(preferredModel);
  if (availableModels.length === 0) {
    return preferred || DEFAULT_GEMINI_MODEL;
  }

  if (preferred && availableModels.some((m) => m.id === preferred)) {
    return preferred;
  }

  if (availableModels.some((m) => m.id === DEFAULT_GEMINI_MODEL)) {
    return DEFAULT_GEMINI_MODEL;
  }

  for (const fallbackId of FALLBACK_MODEL_PRIORITY) {
    if (availableModels.some((m) => m.id === fallbackId)) {
      return fallbackId;
    }
  }

  return availableModels[0].id;
}

/**
 * Builds the ordered fallback model list to attempt if the primary model fails during
 * CV or cover letter generation:
 *   gemini-3.5-flash-lite -> gemini-3.1-flash-lite -> gemini-3.6-flash -> gemini-3.8-flash
 * followed by any remaining discovered `generateContent` models from the user's account.
 */
export function buildFallbackModelChain(
  primaryModel: string,
  availableModels: GeminiModelOption[]
): string[] {
  const primary = normalizeModelId(primaryModel) || DEFAULT_GEMINI_MODEL;
  const availableIds = new Set(availableModels.map((m) => normalizeModelId(m.id)));
  const chain: string[] = [];
  const added = new Set<string>([primary]);

  const addIfNew = (modelId: string) => {
    const normalized = normalizeModelId(modelId);
    if (!normalized || added.has(normalized)) return;
    added.add(normalized);
    chain.push(normalized);
  };

  for (const priorityId of FALLBACK_MODEL_PRIORITY) {
    if (availableIds.size === 0 || availableIds.has(priorityId)) {
      addIfNew(priorityId);
    }
  }

  for (const model of availableModels) {
    addIfNew(model.id);
  }

  return chain;
}

/**
 * Returns true when a Gemini API error indicates HTTP 404 or an unavailable/not-found model.
 */
export function isModelNotFoundError(err: unknown): boolean {
  const msg = extractErrorMessage(err).toLowerCase();
  return (
    msg.includes('404') ||
    msg.includes('not_found') ||
    msg.includes('not found') ||
    msg.includes('is not supported for generatecontent') ||
    msg.includes('does not exist')
  );
}

/**
 * Returns true when a Gemini generation error is retryable / eligible for automatic model
 * fallback: 503 UNAVAILABLE, 429 RESOURCE_EXHAUSTED, or 404 NOT_FOUND.
 */
export function isRetryableGenerationError(err: unknown): boolean {
  const status = extractErrorStatus(err);
  if (status === 503 || status === 429 || status === 404) {
    return true;
  }

  const msg = extractErrorMessage(err).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    isModelNotFoundError(err)
  );
}

function extractErrorStatus(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const record = err as Record<string, unknown>;
  if (typeof record.status === 'number') return record.status;
  if (typeof record.code === 'number') return record.code;
  if (record.error && typeof record.error === 'object') {
    const nested = record.error as Record<string, unknown>;
    if (typeof nested.code === 'number') return nested.code;
  }
  return null;
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err ?? '');
  }
}

/**
 * Executes a Gemini generation call with automatic retry (once after 1.5s) and automatic
 * fallback through other available `generateContent` models when encountering
 * 503 UNAVAILABLE, 429 RESOURCE_EXHAUSTED, or 404 NOT_FOUND.
 */
export async function executeWithRetryAndFallback<T>(params: {
  primaryModel: string;
  availableModels: GeminiModelOption[];
  invoke: (modelId: string) => Promise<T>;
  sleep?: (ms: number) => Promise<void>;
  retryDelayMs?: number;
  loadFallbackModels?: () => Promise<GeminiModelOption[]>;
}): Promise<RetryAndFallbackResult<T>> {
  const primary = normalizeModelId(params.primaryModel) || DEFAULT_GEMINI_MODEL;
  const retryDelayMs = params.retryDelayMs ?? 1500;
  const sleep =
    params.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let lastError: unknown;

  // Attempt 1: selected model
  try {
    const result = await params.invoke(primary);
    return {
      result,
      modelUsed: primary,
      usedFallback: false,
      retriedPrimary: false,
      failedModels: [],
    };
  } catch (err) {
    if (!isRetryableGenerationError(err)) {
      throw err;
    }
    lastError = err;
  }

  // Attempt 2: retry selected model once after 1.5 seconds
  await sleep(retryDelayMs);
  try {
    const result = await params.invoke(primary);
    return {
      result,
      modelUsed: primary,
      usedFallback: false,
      retriedPrimary: true,
      failedModels: [],
    };
  } catch (err) {
    if (!isRetryableGenerationError(err)) {
      throw err;
    }
    lastError = err;
  }

  // Attempt 3+: walk fallback chain from user's available generateContent models
  let modelsForFallback = params.availableModels;
  if (modelsForFallback.length === 0 && params.loadFallbackModels) {
    try {
      modelsForFallback = await params.loadFallbackModels();
    } catch {
      modelsForFallback = [];
    }
  }

  const fallbackChain = buildFallbackModelChain(primary, modelsForFallback);
  const failedModels: string[] = [primary];

  for (const candidateModel of fallbackChain) {
    try {
      const result = await params.invoke(candidateModel);
      return {
        result,
        modelUsed: candidateModel,
        usedFallback: true,
        retriedPrimary: true,
        failedModels,
      };
    } catch (err) {
      if (!isRetryableGenerationError(err)) {
        throw err;
      }
      failedModels.push(candidateModel);
      lastError = err;
    }
  }

  const baseMessage = extractErrorMessage(lastError) || 'Gemini generation failed.';
  throw new Error(
    `All attempted Gemini models failed (${failedModels.join(', ')}). Last error: ${baseMessage}`
  );
}
