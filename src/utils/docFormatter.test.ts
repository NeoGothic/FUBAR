import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCoverLetterHtml,
  buildCvHtml,
  detectBannedCliches,
  escapeHtml,
  formatCareerNotesAppend,
} from './docFormatter';
import type { TailoredCoverLetter, TailoredCV } from '../types';

test('escapeHtml neutralises HTML metacharacters', () => {
  assert.equal(
    escapeHtml('R&D <Lead> "Cloud" & \'Ops\''),
    'R&amp;D &lt;Lead&gt; &quot;Cloud&quot; &amp; &#39;Ops&#39;'
  );
});

test('detectBannedCliches identifies prohibited AI phrases', () => {
  const badLetter =
    "I am thrilled to apply for this role. In today's fast-paced world, my career is a testament to how I delve into complex systems.";
  const detected = detectBannedCliches(badLetter);
  assert.ok(detected.includes('i am thrilled to apply'));
  assert.ok(detected.includes("in today's fast-paced world"));
  assert.ok(detected.includes('testament'));
  assert.ok(detected.includes('delve'));

  const cleanLetter =
    'I have managed UK infrastructure teams for nine years and led our ISO 27001 recertification last autumn.';
  assert.deepEqual(detectBannedCliches(cleanLetter), []);
});

test('buildCvHtml emits semantic HTML headings, bold text, and bullet lists for Google Docs', () => {
  const cv: TailoredCV = {
    fullName: 'Richard Lowery',
    headline: 'IT Infrastructure & Service Delivery Manager',
    contactLine: 'Leeds, UK · richard@example.co.uk',
    professionalSummary: 'Experienced IT leader delivering resilient Microsoft 365 & Azure estates.',
    coreCompetencies: ['ITIL Service Delivery', 'ISO 27001 Governance'],
    experience: [
      {
        role: 'IT Operations Manager',
        organisation: 'Northgate Logistics Ltd',
        location: 'Leeds',
        dates: 'Oct 2024 – Present',
        summary: 'Lead infrastructure & service desk for 420 staff.',
        achievements: ['Cut P1 incident resolution time by 38% across 6 sites.'],
      },
    ],
    education: [
      {
        qualification: 'BSc (Hons) Computer Networks',
        institution: 'University of Leeds',
        dates: '2011 – 2014',
      },
    ],
    certifications: ['ITIL 4 Foundation'],
  };

  const html = buildCvHtml(cv);
  assert.ok(html.includes('<h1>Richard Lowery</h1>'));
  assert.ok(html.includes('<h2>Core Competencies</h2>'));
  assert.ok(html.includes('<li>Cut P1 incident resolution time by 38% across 6 sites.</li>'));
  assert.ok(html.includes('<h3>IT Operations Manager</h3>'));
});

test('buildCoverLetterHtml emits clean paragraph markup', () => {
  const letter: TailoredCoverLetter = {
    senderLine: 'Richard Lowery · Leeds, UK',
    dateLine: '14 June 2026',
    recipientLine: 'Hiring Manager, Pennine Health Group',
    subjectLine: 'Application: IT Manager',
    salutation: 'Dear Hiring Manager,',
    paragraphs: ['First paragraph about relevant experience.', 'Second paragraph about outcomes.'],
    signOff: 'Kind regards,',
    signatureName: 'Richard Lowery',
  };
  const html = buildCoverLetterHtml(letter);
  assert.ok(html.includes('<p>Dear Hiring Manager,</p>'));
  assert.ok(html.includes('<p>First paragraph about relevant experience.</p>'));
  assert.ok(html.includes('<strong>Richard Lowery</strong>'));
});

test('formatCareerNotesAppend appends verified answers without erasing previous notes', () => {
  const updated = formatCareerNotesAppend(
    [
      {
        questionTitle: 'Gap between June 2024 and October 2024',
        question: 'Can you clarify the four-month gap?',
        answer: 'Took planned parental leave and completed Azure Administrator study.',
        category: 'timeline_gap',
        recordedAt: '14 June 2026',
        jobContext: 'IT Manager-June 2026-Indeed',
      },
    ],
    'Verified Career Notes\nExisting verified note: Managed £450k annual IT budget.',
    'IT Manager-June 2026-Indeed'
  );

  assert.ok(updated.includes('Managed £450k annual IT budget.'));
  assert.ok(updated.includes('--- Verified Clarifications: IT Manager-June 2026-Indeed (14 June 2026) ---'));
  assert.ok(updated.includes('Confirmed Answer: Took planned parental leave'));
});
