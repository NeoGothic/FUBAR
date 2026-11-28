export const BLOCKED_FETCH_MESSAGE =
  'This site restricts automated reading—please paste the job description text below. Your URL has been saved for reference.';

const KNOWN_JOB_BOARDS: Array<{ match: (host: string) => boolean; label: string }> = [
  { match: (h) => h === 'indeed.com' || h.endsWith('.indeed.com') || h.includes('indeed.'), label: 'Indeed' },
  { match: (h) => h === 'linkedin.com' || h.endsWith('.linkedin.com'), label: 'LinkedIn' },
  { match: (h) => h === 'reed.co.uk' || h.endsWith('.reed.co.uk'), label: 'Reed' },
  { match: (h) => h === 'cv-library.co.uk' || h.endsWith('.cv-library.co.uk'), label: 'CV-Library' },
  { match: (h) => h === 'totaljobs.com' || h.endsWith('.totaljobs.com'), label: 'Totaljobs' },
  { match: (h) => h.includes('civilservicejobs'), label: 'Civil Service Jobs' },
  { match: (h) => h === 'glassdoor.com' || h.endsWith('.glassdoor.com') || h.includes('glassdoor.'), label: 'Glassdoor' },
  { match: (h) => h === 'cwjobs.co.uk' || h.endsWith('.cwjobs.co.uk'), label: 'CWJobs' },
  { match: (h) => h === 'monster.co.uk' || h.endsWith('.monster.co.uk') || h === 'monster.com' || h.endsWith('.monster.com'), label: 'Monster' },
  { match: (h) => h === 'jobs.nhs.uk' || h.endsWith('.nhs.uk') || h.endsWith('.trac.jobs'), label: 'NHS Jobs' },
  { match: (h) => h.includes('myworkdayjobs.com'), label: 'Workday' },
  { match: (h) => h.endsWith('greenhouse.io'), label: 'Greenhouse' },
  { match: (h) => h.endsWith('lever.co'), label: 'Lever' },
  { match: (h) => h.includes('welcometothejungle.com'), label: 'Welcome to the Jungle' },
];

/**
 * Safely parses an http:// or https:// URL. Returns null for empty, malformed,
 * or non-HTTP(S) URLs (preventing javascript: or data: links).
 */
export function parseValidHttpUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Normalizes a valid HTTP(S) job posting URL string, or returns empty string if invalid.
 */
export function sanitizeHttpUrl(raw?: string): string {
  if (!raw) return '';
  const parsed = parseValidHttpUrl(raw);
  return parsed ? parsed.toString() : '';
}

/**
 * Infers a clean Job Source label from a valid job posting URL.
 * Recognises major job boards (Indeed, LinkedIn, Reed, CV-Library, Totaljobs,
 * Civil Service Jobs, etc.) and falls back to the clean domain name without `www.`.
 */
export function detectJobSourceFromUrl(rawUrl: string): string {
  const parsed = parseValidHttpUrl(rawUrl);
  if (!parsed) return '';

  const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');

  for (const board of KNOWN_JOB_BOARDS) {
    if (board.match(hostname)) {
      return board.label;
    }
  }

  return hostname;
}

/**
 * Returns true if the URL belongs to a major job board known to block automated scraping.
 */
export function isCommonlyBlockedJobBoard(rawUrl: string): boolean {
  const parsed = parseValidHttpUrl(rawUrl);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  return (
    host.includes('linkedin.com') ||
    host.includes('indeed.') ||
    host.includes('glassdoor.') ||
    host.includes('reed.co.uk') ||
    host.includes('totaljobs.com') ||
    host.includes('cv-library.co.uk')
  );
}
