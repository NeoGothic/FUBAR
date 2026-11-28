import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApplicationFolderName,
  formatDefaultDate,
  sanitizeFolderSegment,
  validateJobInput,
} from './folderName';

test('formatDefaultDate formats Month Year cleanly', () => {
  const sampleDate = new Date(2026, 5, 15); // June 2026
  assert.equal(formatDefaultDate(sampleDate), 'June 2026');
});

test('sanitizeFolderSegment removes forbidden characters while preserving spaces and hyphens', () => {
  assert.equal(
    sanitizeFolderSegment('IT Manager / Cloud-Ops: UK?'),
    'IT Manager Cloud-Ops UK'
  );
  assert.equal(
    sanitizeFolderSegment('Senior DevOps - Platform | Lead*'),
    'Senior DevOps - Platform Lead'
  );
});

test('buildApplicationFolderName outputs exact {job_title}-{date}-{job_source} format', () => {
  assert.equal(
    buildApplicationFolderName('IT Manager', 'June 2026', 'Indeed'),
    'IT Manager-June 2026-Indeed'
  );
  assert.equal(
    buildApplicationFolderName('Head of IT: Operations/UK', 'June 2026', 'Company Website'),
    'Head of IT OperationsUK-June 2026-Company Website'
  );
});

test('validateJobInput catches missing required fields and short descriptions', () => {
  const emptyErrors = validateJobInput({
    jobTitle: '',
    date: '',
    jobSource: '',
    jobDescription: '',
  });
  assert.ok(emptyErrors.jobTitle);
  assert.ok(emptyErrors.date);
  assert.ok(emptyErrors.jobSource);
  assert.ok(emptyErrors.jobDescription);

  const shortDescErrors = validateJobInput({
    jobTitle: 'IT Manager',
    date: 'June 2026',
    jobSource: 'Indeed',
    jobDescription: 'Too short',
  });
  assert.equal(shortDescErrors.jobTitle, undefined);
  assert.ok(shortDescErrors.jobDescription);

  const validErrors = validateJobInput({
    jobTitle: 'IT Manager',
    date: 'June 2026',
    jobSource: 'Indeed',
    jobDescription:
      'We are hiring an IT Manager to lead infrastructure, service desk operations, cyber resilience, and supplier budgets.',
  });
  assert.deepEqual(validErrors, {});
});
