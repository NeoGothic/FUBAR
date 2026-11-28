import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectJobSourceFromUrl,
  isCommonlyBlockedJobBoard,
  parseValidHttpUrl,
  sanitizeHttpUrl,
} from './jobUrl';

test('parseValidHttpUrl accepts valid http/https URLs and rejects unsafe or invalid ones', () => {
  assert.ok(parseValidHttpUrl('https://www.indeed.co.uk/viewjob?jk=abc123'));
  assert.ok(parseValidHttpUrl('http://careers.example.co.uk/jobs/42'));
  assert.equal(parseValidHttpUrl('javascript:alert(1)'), null);
  assert.equal(parseValidHttpUrl('not-a-url'), null);
  assert.equal(parseValidHttpUrl('https://localhost'), null);
  assert.equal(sanitizeHttpUrl('javascript:void(0)'), '');
});

test('detectJobSourceFromUrl recognises major job boards and falls back to clean domain name', () => {
  assert.equal(
    detectJobSourceFromUrl('https://www.indeed.co.uk/viewjob?jk=12345'),
    'Indeed'
  );
  assert.equal(
    detectJobSourceFromUrl('https://uk.linkedin.com/jobs/view/987654321'),
    'LinkedIn'
  );
  assert.equal(
    detectJobSourceFromUrl('https://www.reed.co.uk/jobs/it-manager/512345'),
    'Reed'
  );
  assert.equal(
    detectJobSourceFromUrl('https://www.cv-library.co.uk/job/222222/it-manager'),
    'CV-Library'
  );
  assert.equal(
    detectJobSourceFromUrl('https://www.totaljobs.com/job/it-manager/job101'),
    'Totaljobs'
  );
  assert.equal(
    detectJobSourceFromUrl(
      'https://www.civilservicejobs.service.gov.uk/csr/jobs.cgi?jcode=1900001'
    ),
    'Civil Service Jobs'
  );
  assert.equal(
    detectJobSourceFromUrl('https://www.northgatelogistics.co.uk/careers/it-manager'),
    'northgatelogistics.co.uk'
  );
});

test('isCommonlyBlockedJobBoard identifies major restricted job boards', () => {
  assert.equal(isCommonlyBlockedJobBoard('https://www.linkedin.com/jobs/view/123'), true);
  assert.equal(isCommonlyBlockedJobBoard('https://www.indeed.co.uk/viewjob?jk=123'), true);
  assert.equal(isCommonlyBlockedJobBoard('https://careers.northgatelogistics.co.uk/role'), false);
});
