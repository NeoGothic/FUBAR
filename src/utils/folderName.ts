import type { JobInput } from '../types';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Formats a date as "Month Year" (e.g., "June 2026").
 */
export function formatDefaultDate(date: Date = new Date()): string {
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Sanitises only characters forbidden in file/folder names (/ \ : * ? " < > | and ASCII control chars)
 * while preserving spaces, hyphens, parentheses, and normal punctuation.
 */
export function sanitizeFolderSegment(value: string): string {
  return value
    .replace(/[/\\:*?"<>|\u0000-\u001f]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Builds the exact Google Drive subfolder name in the format:
 * `{job_title}-{date}-{job_source}` (e.g., `IT Manager-June 2026-Indeed`).
 */
export function buildApplicationFolderName(
  jobTitle: string,
  date: string,
  jobSource: string
): string {
  const cleanTitle = sanitizeFolderSegment(jobTitle) || 'Untitled Role';
  const cleanDate = sanitizeFolderSegment(date) || formatDefaultDate();
  const cleanSource = sanitizeFolderSegment(jobSource) || 'Direct';
  return `${cleanTitle}-${cleanDate}-${cleanSource}`;
}

/**
 * Validates Job Details form fields strictly without substituting silent fallback values.
 */
export function validateJobInput(input: JobInput): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!sanitizeFolderSegment(input.jobTitle)) {
    errors.jobTitle = 'Enter a job title (for example, IT Manager).';
  }
  if (!sanitizeFolderSegment(input.date)) {
    errors.date = 'Enter an application month and year (for example, June 2026).';
  }
  if (!sanitizeFolderSegment(input.jobSource)) {
    errors.jobSource = 'Enter where you found the role (for example, Indeed or LinkedIn).';
  }
  const desc = input.jobDescription.trim();
  if (!desc) {
    errors.jobDescription = 'Paste the full job description so requirements can be audited honestly.';
  } else if (desc.length < 40) {
    errors.jobDescription = 'Please paste more of the job description (at least 40 characters) for an accurate audit.';
  }

  return errors;
}

/**
 * Formats byte count into a human-readable string.
 */
export function formatFileSize(bytesStr?: string): string {
  if (!bytesStr) return 'Google Doc';
  const bytes = Number(bytesStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
