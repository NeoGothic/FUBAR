import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampScore,
  computeCompatibilityDelta,
  getCompatibilityTier,
  getCompatibilityVerdictLabel,
  normalizeJobCompatibility,
} from './compatibilityScore';

describe('compatibilityScore utilities', () => {
  it('clamps and rounds scores strictly to 0-100', () => {
    assert.equal(clampScore(82.6), 83);
    assert.equal(clampScore(-12), 0);
    assert.equal(clampScore(130), 100);
    assert.equal(clampScore('74'), 74);
    assert.equal(clampScore(Number.NaN, 50), 50);
  });

  it('maps exact tier thresholds to canonical verdict labels', () => {
    assert.equal(getCompatibilityTier(100), 'strong');
    assert.equal(getCompatibilityVerdictLabel(85), 'Strong Match');

    assert.equal(getCompatibilityTier(84), 'good');
    assert.equal(getCompatibilityVerdictLabel(70), 'Good Fit');

    assert.equal(getCompatibilityTier(69), 'partial');
    assert.equal(getCompatibilityVerdictLabel(50), 'Partial Match (Stretch Role)');

    assert.equal(getCompatibilityTier(49), 'low');
    assert.equal(getCompatibilityVerdictLabel(0), 'Low Match (Significant Gaps)');
  });

  it('normalises compatibility payloads and enforces canonical verdict labels', () => {
    const normalized = normalizeJobCompatibility({
      score: 82.2,
      verdictLabel: 'Wrong Label',
      breakdown: {
        coreSkillsAndTech: 91,
        experienceAndSeniority: 108,
        qualificationsAndCerts: -5,
      },
      summary: '  Strong alignment on IT operations; missing ISO 27001 Stage 2 audit.  ',
      topStrengths: [
        'Multi-site M365 & Intune leadership',
        'Multi-site M365 & Intune leadership',
        'Cyber Essentials Plus delivery',
        '£380k budget ownership',
        'ITIL incident triage',
        'Azure hybrid estates',
        'Sixth item trimmed',
      ],
      missingOrWeakAreas: ['  ISO 27001 Stage 2 audit  ', '', 'SAP ERP'],
    });

    assert.equal(normalized.score, 82);
    assert.equal(normalized.verdictLabel, 'Good Fit');
    assert.deepEqual(normalized.breakdown, {
      coreSkillsAndTech: 91,
      experienceAndSeniority: 100,
      qualificationsAndCerts: 0,
    });
    assert.equal(
      normalized.summary,
      'Strong alignment on IT operations; missing ISO 27001 Stage 2 audit.'
    );
    assert.equal(normalized.topStrengths.length, 5);
    assert.deepEqual(normalized.missingOrWeakAreas, ['ISO 27001 Stage 2 audit', 'SAP ERP']);
  });

  it('computes compatibility score delta cleanly', () => {
    assert.equal(computeCompatibilityDelta(79, 85), 6);
    assert.equal(computeCompatibilityDelta(80, 80), 0);
    assert.equal(computeCompatibilityDelta(75, 72), -3);
    assert.equal(computeCompatibilityDelta(undefined, 85), null);
  });
});
