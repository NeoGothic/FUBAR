import type {
  CareerNoteEntry,
  JobCompatibility,
  SpellingLocale,
  TailoredCoverLetter,
  TailoredCV,
} from '../types';
import { computeCompatibilityDelta } from './compatibilityScore';

export const BANNED_AI_CLICHES = [
  'delve',
  'tapestry',
  'testament',
  "in today's fast-paced world",
  'in todays fast-paced world',
  'i am thrilled to apply',
  'thrilled to apply',
  'dynamic professional',
  'leverage synergies',
  'hit the ground running',
  'seasoned professional',
  'game-changer',
  'ever-evolving landscape',
  'passionate and results-driven',
  'proven track record of excellence',
] as const;

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Scans prose for banned generic AI clichés (case-insensitive word/phrase match).
 */
export function detectBannedCliches(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const cliche of BANNED_AI_CLICHES) {
    const escaped = cliche.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(lower)) {
      found.push(cliche);
    }
  }
  return found;
}

/**
 * Generates clean semantic HTML optimised for Google Drive v3 multipart upload conversion
 * to an editable Google Doc (`mimeType: 'application/vnd.google-apps.document'`).
 */
export function buildCvHtml(cv: TailoredCV): string {
  const competenciesHtml =
    cv.coreCompetencies.length > 0
      ? `<h2>Core Competencies</h2><ul>${cv.coreCompetencies
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join('')}</ul>`
      : '';

  const experienceHtml = cv.experience
    .map((exp) => {
      const bullets =
        exp.achievements.length > 0
          ? `<ul>${exp.achievements
              .map((ach) => `<li>${escapeHtml(ach)}</li>`)
              .join('')}</ul>`
          : '';
      const meta = [exp.organisation, exp.location, exp.dates]
        .filter(Boolean)
        .map(escapeHtml)
        .join(' | ');
      return `
        <h3>${escapeHtml(exp.role)}</h3>
        <p><strong>${meta}</strong></p>
        ${exp.summary ? `<p>${escapeHtml(exp.summary)}</p>` : ''}
        ${bullets}
      `;
    })
    .join('');

  const educationHtml =
    cv.education.length > 0
      ? `<h2>Education</h2>${cv.education
          .map(
            (ed) =>
              `<p><strong>${escapeHtml(ed.qualification)}</strong> — ${escapeHtml(
                ed.institution
              )}${ed.dates ? ` (${escapeHtml(ed.dates)})` : ''}${
                ed.details ? `<br/>${escapeHtml(ed.details)}` : ''
              }</p>`
          )
          .join('')}`
      : '';

  const certificationsHtml =
    cv.certifications.length > 0
      ? `<h2>Certifications &amp; Training</h2><ul>${cv.certifications
          .map((cert) => `<li>${escapeHtml(cert)}</li>`)
          .join('')}</ul>`
      : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #111827; line-height: 1.45; font-size: 10.5pt; }
    h1 { font-size: 20pt; margin-bottom: 4pt; color: #0f172a; }
    h2 { font-size: 12pt; margin-top: 14pt; margin-bottom: 6pt; border-bottom: 1px solid #cbd5e1; padding-bottom: 2pt; color: #0f172a; }
    h3 { font-size: 11pt; margin-top: 10pt; margin-bottom: 2pt; color: #0f172a; }
    p { margin: 4pt 0; }
    ul { margin: 4pt 0 8pt 18pt; padding: 0; }
    li { margin-bottom: 3pt; }
  </style>
</head>
<body>
  <h1>${escapeHtml(cv.fullName)}</h1>
  ${cv.headline ? `<p><strong>${escapeHtml(cv.headline)}</strong></p>` : ''}
  ${cv.contactLine ? `<p>${escapeHtml(cv.contactLine)}</p>` : ''}
  <h2>Professional Profile</h2>
  <p>${escapeHtml(cv.professionalSummary)}</p>
  ${competenciesHtml}
  <h2>Professional Experience</h2>
  ${experienceHtml}
  ${educationHtml}
  ${certificationsHtml}
</body>
</html>`;
}

/**
 * Generates clean semantic HTML for an editable Google Doc Cover Letter.
 */
export function buildCoverLetterHtml(letter: TailoredCoverLetter): string {
  const paragraphsHtml = letter.paragraphs
    .filter((p) => p.trim().length > 0)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n  ');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: Georgia, "Times New Roman", serif; color: #111827; line-height: 1.55; font-size: 11pt; }
    p { margin: 0 0 11pt 0; }
  </style>
</head>
<body>
  ${letter.senderLine ? `<p><strong>${escapeHtml(letter.senderLine)}</strong></p>` : ''}
  ${letter.dateLine ? `<p>${escapeHtml(letter.dateLine)}</p>` : ''}
  ${letter.recipientLine ? `<p>${escapeHtml(letter.recipientLine)}</p>` : ''}
  ${letter.subjectLine ? `<p><strong>${escapeHtml(letter.subjectLine)}</strong></p>` : ''}
  <p>${escapeHtml(letter.salutation)}</p>
  ${paragraphsHtml}
  <p>${escapeHtml(letter.signOff)}</p>
  <p><strong>${escapeHtml(letter.signatureName)}</strong></p>
</body>
</html>`;
}

/**
 * Appends confirmed clarification Q&A entries cleanly to the plain-text Verified Career Notes content.
 */
export function formatCareerNotesAppend(
  entries: CareerNoteEntry[],
  existingContent: string,
  jobContext: string
): string {
  const trimmedExisting = existingContent.trim();
  const baseHeader =
    trimmedExisting.length > 0
      ? trimmedExisting
      : 'Verified Career Notes\nConfirmed facts, timeline explanations, and clarifications verified by the candidate.';

  if (entries.length === 0) {
    return baseHeader;
  }

  const dateStamp = entries[0]?.recordedAt || new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const blockLines = [
    `--- Verified Clarifications: ${jobContext} (${dateStamp}) ---`,
    ...entries.map((entry) => {
      const categoryLabel =
        entry.category === 'timeline_gap'
          ? 'Timeline Clarification'
          : entry.category === 'missing_requirement'
            ? 'Qualification / Skill Confirmation'
            : 'Scope & Role Clarification';
      return `[${categoryLabel}] ${entry.questionTitle}\nQ: ${entry.question}\nConfirmed Answer: ${entry.answer}`;
    }),
  ];

  return `${baseHeader}\n\n${blockLines.join('\n\n')}`;
}

/**
 * Converts plain-text Verified Career Notes into clean semantic HTML for Google Doc updates.
 */
export function careerNotesTextToHtml(plainText: string): string {
  const lines = plainText.split(/\r?\n/);
  const htmlParts: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line === 'Verified Career Notes') {
      htmlParts.push(`<h1>${escapeHtml(line)}</h1>`);
    } else if (line.startsWith('--- ') && line.endsWith(' ---')) {
      htmlParts.push(`<h2>${escapeHtml(line.replace(/^---\s*|\s*---$/g, ''))}</h2>`);
    } else if (line.startsWith('Confirmed Answer:')) {
      const rest = line.slice('Confirmed Answer:'.length).trim();
      htmlParts.push(`<p><strong>Confirmed Answer:</strong> ${escapeHtml(rest)}</p>`);
    } else if (line.startsWith('Q:')) {
      const rest = line.slice('Q:'.length).trim();
      htmlParts.push(`<p><strong>Q:</strong> ${escapeHtml(rest)}</p>`);
    } else {
      htmlParts.push(`<p>${escapeHtml(line)}</p>`);
    }
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #111827; line-height: 1.5; font-size: 10.5pt; }
    h1 { font-size: 18pt; margin-bottom: 6pt; }
    h2 { font-size: 12pt; margin-top: 14pt; margin-bottom: 6pt; border-bottom: 1px solid #cbd5e1; padding-bottom: 2pt; }
    p { margin: 4pt 0; }
  </style>
</head>
<body>
  ${htmlParts.join('\n  ')}
</body>
</html>`;
}

export function cvToPlainText(cv: TailoredCV): string {
  const lines: string[] = [
    cv.fullName,
    cv.headline,
    cv.contactLine,
    '',
    'PROFESSIONAL PROFILE',
    cv.professionalSummary,
  ];

  if (cv.coreCompetencies.length > 0) {
    lines.push('', 'CORE COMPETENCIES', ...cv.coreCompetencies.map((c) => `• ${c}`));
  }

  lines.push('', 'PROFESSIONAL EXPERIENCE');
  for (const exp of cv.experience) {
    lines.push(
      '',
      `${exp.role} — ${exp.organisation}${exp.location ? `, ${exp.location}` : ''} (${exp.dates})`
    );
    if (exp.summary) lines.push(exp.summary);
    for (const ach of exp.achievements) {
      lines.push(`• ${ach}`);
    }
  }

  if (cv.education.length > 0) {
    lines.push('', 'EDUCATION');
    for (const ed of cv.education) {
      lines.push(
        `${ed.qualification} — ${ed.institution}${ed.dates ? ` (${ed.dates})` : ''}${
          ed.details ? ` — ${ed.details}` : ''
        }`
      );
    }
  }

  if (cv.certifications.length > 0) {
    lines.push('', 'CERTIFICATIONS & TRAINING', ...cv.certifications.map((c) => `• ${c}`));
  }

  return lines.filter((line, idx) => !(line === '' && lines[idx - 1] === '')).join('\n');
}

export function coverLetterToPlainText(letter: TailoredCoverLetter): string {
  const parts = [
    letter.senderLine,
    letter.dateLine,
    letter.recipientLine,
    letter.subjectLine,
    '',
    letter.salutation,
    '',
    ...letter.paragraphs.flatMap((p) => [p, '']),
    letter.signOff,
    letter.signatureName,
  ];
  return parts.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function getLocaleLabel(locale: SpellingLocale): string {
  switch (locale) {
    case 'en-GB':
      return 'UK English (British spelling)';
    case 'en-US':
      return 'US English (American spelling)';
    case 'en-AU':
      return 'Australian English';
    case 'en-CA':
      return 'Canadian English';
  }
}

/**
 * Generates an editable Google Doc titled `Application Details` stored inside
 * `{job_title}-{date}-{job_source}` with role metadata and a direct clickable link
 * back to the original job posting for interview preparation.
 */
export function buildApplicationDetailsHtml(params: {
  jobTitle: string;
  date: string;
  jobSource: string;
  jobUrl?: string;
  folderName: string;
  compatibility?: JobCompatibility;
  initialCompatibilityScore?: number;
}): string {
  const safeUrl =
    params.jobUrl && /^https?:\/\//i.test(params.jobUrl.trim()) ? params.jobUrl.trim() : '';

  const urlRow = safeUrl
    ? `<p><strong>Original Job Advert:</strong> <a href="${escapeHtml(safeUrl)}">${escapeHtml(
        safeUrl
      )}</a></p>`
    : '<p><strong>Original Job Advert:</strong> Not provided</p>';

  const comp = params.compatibility;
  const delta = comp
    ? computeCompatibilityDelta(params.initialCompatibilityScore, comp.score)
    : null;
  const deltaText =
    delta !== null && delta !== 0
      ? ` (${delta > 0 ? `+${delta}%` : `${delta}%`} after clarifications)`
      : '';

  const compatibilitySection = comp
    ? `
  <h2>Verified Job Compatibility Score</h2>
  <p><strong>Overall Match:</strong> ${comp.score}% — ${escapeHtml(comp.verdictLabel)}${escapeHtml(deltaText)}</p>
  <p>${escapeHtml(comp.summary)}</p>
  <ul>
    <li><strong>Core Skills &amp; Tech:</strong> ${comp.breakdown.coreSkillsAndTech}%</li>
    <li><strong>Experience &amp; Seniority:</strong> ${comp.breakdown.experienceAndSeniority}%</li>
    <li><strong>Qualifications &amp; Certs:</strong> ${comp.breakdown.qualificationsAndCerts}%</li>
  </ul>
  ${
    comp.topStrengths.length > 0
      ? `<p><strong>What Matches (Verified):</strong></p><ul>${comp.topStrengths
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join('')}</ul>`
      : ''
  }
  ${
    comp.missingOrWeakAreas.length > 0
      ? `<p><strong>Holding Score Back (Genuine Gaps):</strong></p><ul>${comp.missingOrWeakAreas
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join('')}</ul>`
      : ''
  }`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #111827; line-height: 1.5; font-size: 10.5pt; }
    h1 { font-size: 17pt; margin-bottom: 6pt; color: #0f172a; }
    h2 { font-size: 11.5pt; margin-top: 14pt; margin-bottom: 6pt; border-bottom: 1px solid #cbd5e1; padding-bottom: 2pt; color: #0f172a; }
    p { margin: 4pt 0; }
    ul { margin: 4pt 0 8pt 18pt; padding: 0; }
    li { margin-bottom: 2pt; }
    a { color: #0f4c5c; }
  </style>
</head>
<body>
  <h1>Application Details — ${escapeHtml(params.jobTitle.trim())}</h1>
  <p><strong>Role:</strong> ${escapeHtml(params.jobTitle.trim())}</p>
  <p><strong>Application Date:</strong> ${escapeHtml(params.date.trim())}</p>
  <p><strong>Job Source:</strong> ${escapeHtml(params.jobSource.trim())}</p>
  <p><strong>Application Folder:</strong> ${escapeHtml(params.folderName)}</p>
  ${urlRow}
  ${compatibilitySection}
  <h2>Interview Preparation Notes</h2>
  <p>Use this document to track recruiter contacts, interview dates, questions to ask, and follow-up notes for this application.</p>
</body>
</html>`;
}

