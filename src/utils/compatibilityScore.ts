import type { CompatibilityTier, JobCompatibility } from '../types';

export function clampScore(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function getCompatibilityTier(score: number): CompatibilityTier {
  const clamped = clampScore(score);
  if (clamped >= 85) return 'strong';
  if (clamped >= 70) return 'good';
  if (clamped >= 50) return 'partial';
  return 'low';
}

export function getCompatibilityVerdictLabel(score: number): string {
  const tier = getCompatibilityTier(score);
  switch (tier) {
    case 'strong':
      return 'Strong Match';
    case 'good':
      return 'Good Fit';
    case 'partial':
      return 'Partial Match (Stretch Role)';
    case 'low':
      return 'Low Match (Significant Gaps)';
  }
}

function sanitizeStringList(items: unknown, maxItems?: number): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of items) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
    if (maxItems && cleaned.length >= maxItems) break;
  }
  return cleaned;
}

/**
 * Normalises Gemini or sandbox compatibility payloads:
 * - Clamps all scores to integers 0..100
 * - Enforces canonical verdictLabel matching the exact score tier thresholds
 * - Cleans and deduplicates strengths and missing/weak areas
 */
export function normalizeJobCompatibility(
  raw: Partial<JobCompatibility> | undefined | null
): JobCompatibility {
  const coreSkillsAndTech = clampScore(raw?.breakdown?.coreSkillsAndTech, 0);
  const experienceAndSeniority = clampScore(raw?.breakdown?.experienceAndSeniority, 0);
  const qualificationsAndCerts = clampScore(raw?.breakdown?.qualificationsAndCerts, 0);

  const fallbackOverall =
    raw?.breakdown &&
    (raw.breakdown.coreSkillsAndTech !== undefined ||
      raw.breakdown.experienceAndSeniority !== undefined ||
      raw.breakdown.qualificationsAndCerts !== undefined)
      ? Math.round(
          coreSkillsAndTech * 0.45 +
            experienceAndSeniority * 0.35 +
            qualificationsAndCerts * 0.2
        )
      : 0;

  const score =
    raw?.score !== undefined && raw?.score !== null
      ? clampScore(raw.score, fallbackOverall)
      : fallbackOverall;

  const verdictLabel = getCompatibilityVerdictLabel(score);
  const summary =
    typeof raw?.summary === 'string' && raw.summary.trim().length > 0
      ? raw.summary.trim()
      : 'Compatibility evaluated strictly from verified experience and qualifications in your CV and Career Notes.';

  return {
    score,
    verdictLabel,
    breakdown: {
      coreSkillsAndTech,
      experienceAndSeniority,
      qualificationsAndCerts,
    },
    summary,
    topStrengths: sanitizeStringList(raw?.topStrengths, 5),
    missingOrWeakAreas: sanitizeStringList(raw?.missingOrWeakAreas, 8),
  };
}

export function computeCompatibilityDelta(
  initialScore?: number | null,
  finalScore?: number | null
): number | null {
  if (
    typeof initialScore !== 'number' ||
    !Number.isFinite(initialScore) ||
    typeof finalScore !== 'number' ||
    !Number.isFinite(finalScore)
  ) {
    return null;
  }
  return clampScore(finalScore) - clampScore(initialScore);
}
