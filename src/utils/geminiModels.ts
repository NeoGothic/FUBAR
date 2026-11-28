import type { GeminiModelOption } from '../types';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export interface RawGoogleModelEntry {
  name?: string;
  displayName?: string;
  description?: string;
  supportedGenerationMethods?: string[];
}

/**
 * Strips any leading "models/" prefix and trims whitespace.
 */
export function normalizeModelId(raw: string): string {
  return raw.trim().replace(/^models\//i, '');
}

/**
 * Extracts models from Google's `/v1beta/models` response that support `generateContent`.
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
    seen.add(id);

    results.push({
      id,
      displayName: entry.displayName?.trim() || id,
      description: entry.description?.trim() || '',
    });
  }

  return results;
}

/**
 * Parses a numeric version tuple from a Gemini model ID for recency sorting.
 * Example: "gemini-3.8-flash" -> [3, 8], "gemini-3.1-flash-lite" -> [3, 1].
 */
export function extractGeminiVersion(modelId: string): [number, number] {
  const match = modelId.toLowerCase().match(/gemini-(\d+)(?:\.(\d+))?/);
  if (!match) return [0, 0];
  return [Number(match[1]) || 0, Number(match[2]) || 0];
}

function isSpecializedNonTextModel(modelId: string): boolean {
  const lower = modelId.toLowerCase();
  return (
    lower.includes('tts') ||
    lower.includes('image') ||
    lower.includes('audio') ||
    lower.includes('live') ||
    lower.includes('transcribe') ||
    lower.includes('embedding') ||
    lower.includes('vision') ||
    lower.includes('robotics') ||
    lower.includes('computer-use') ||
    lower.includes('veo') ||
    lower.includes('lyria') ||
    lower.includes('banana')
  );
}

/**
 * Selects the best text-capable model from a discovered `/v1beta/models` list:
 * 1. Exact match for `preferredModel` (default `gemini-3.8-flash`) if available.
 * 2. Exact match for `DEFAULT_GEMINI_MODEL` (`gemini-3.8-flash`) if available.
 * 3. Newest available text-capable `flash` model (preferring non-lite, non-deprecated,
 *    stable over preview/exp when versions tie).
 * 4. First available non-specialized `gemini-*` text model.
 * 5. Falls back to `DEFAULT_GEMINI_MODEL` if list is empty.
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

  const flashCandidates = availableModels.filter((m) => {
    const lower = m.id.toLowerCase();
    return (
      lower.startsWith('gemini-') &&
      lower.includes('flash') &&
      !isSpecializedNonTextModel(lower)
    );
  });

  const pool =
    flashCandidates.length > 0
      ? flashCandidates
      : availableModels.filter(
          (m) => m.id.toLowerCase().startsWith('gemini-') && !isSpecializedNonTextModel(m.id)
        );

  if (pool.length === 0) {
    return availableModels[0].id;
  }

  const sorted = [...pool].sort((a, b) => {
    const [aMaj, aMin] = extractGeminiVersion(a.id);
    const [bMaj, bMin] = extractGeminiVersion(b.id);
    if (bMaj !== aMaj) return bMaj - aMaj;
    if (bMin !== aMin) return bMin - aMin;

    const aLower = a.id.toLowerCase();
    const bLower = b.id.toLowerCase();

    // Prefer standard flash over flash-lite at the same version
    const aLite = aLower.includes('lite') ? 1 : 0;
    const bLite = bLower.includes('lite') ? 1 : 0;
    if (aLite !== bLite) return aLite - bLite;

    // Prefer stable over preview/exp at the same version
    const aUnstable = aLower.includes('exp') || aLower.includes('preview') ? 1 : 0;
    const bUnstable = bLower.includes('exp') || bLower.includes('preview') ? 1 : 0;
    if (aUnstable !== bUnstable) return aUnstable - bUnstable;

    return b.id.localeCompare(a.id);
  });

  return sorted[0].id;
}

/**
 * Returns true when a Gemini API error indicates HTTP 404 or an unavailable/not-found model.
 */
export function isModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('404') ||
    lower.includes('not_found') ||
    lower.includes('not found') ||
    lower.includes('is not supported for generatecontent') ||
    lower.includes('does not exist')
  );
}
