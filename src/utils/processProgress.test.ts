import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRITISH_BANTER_LINES,
  SERIOUS_STATUS_LINES,
  STATUS_TICKER_INTERVAL_MS,
  computeProgressPercent,
  computeStageStatuses,
  formatElapsedTimer,
  getPipelineStages,
  shuffleStatusLines,
} from './processProgress';

test('STATUS_TICKER_INTERVAL_MS is 7500ms for comfortable reading', () => {
  assert.equal(STATUS_TICKER_INTERVAL_MS, 7500);
});

test('getPipelineStages returns 5 audit stages and 5 generate stages with dynamic folder name', () => {
  const auditStages = getPipelineStages('audit');
  assert.equal(auditStages.length, 5);
  assert.equal(auditStages[0].title, 'Connecting to Google Drive');
  assert.equal(auditStages[4].title, 'Comparing Documents & Keywords');

  const genStages = getPipelineStages('generate', 'IT Manager-June 2026-Indeed');
  assert.equal(genStages.length, 5);
  assert.equal(genStages[0].title, 'Analysing Writing Examples');
  assert.match(genStages[4].description, /IT Manager-June 2026-Indeed/);
});

test('computeStageStatuses marks completed, active, and pending stages accurately', () => {
  const stages = getPipelineStages('audit');
  const mid = computeStageStatuses(stages, 2, false);
  assert.deepEqual(
    mid.map((s) => s.status),
    ['completed', 'completed', 'active', 'pending', 'pending']
  );

  const done = computeStageStatuses(stages, 4, true);
  assert.deepEqual(
    done.map((s) => s.status),
    ['completed', 'completed', 'completed', 'completed', 'completed']
  );
});

test('computeProgressPercent holds at or below 92% before completion and snaps to 100% when complete', () => {
  const stages = getPipelineStages('audit');
  const early = computeProgressPercent(stages, 0, 0, false);
  assert.ok(early >= 4 && early <= 18);

  const longWait = computeProgressPercent(stages, 4, 60000, false);
  assert.ok(longWait >= 85 && longWait <= 92, `Expected 85-92%, got ${longWait}`);

  const finished = computeProgressPercent(stages, 4, 500, true);
  assert.equal(finished, 100);
});

test('formatElapsedTimer renders MM:SSs format cleanly', () => {
  assert.equal(formatElapsedTimer(0), '00:00s');
  assert.equal(formatElapsedTimer(4200), '00:04s');
  assert.equal(formatElapsedTimer(65000), '01:05s');
  assert.equal(formatElapsedTimer(-100), '00:00s');
});

test('shuffleStatusLines preserves all entries without mutating source array', () => {
  const original = [...BRITISH_BANTER_LINES];
  const shuffled = shuffleStatusLines(BRITISH_BANTER_LINES, () => 0.3);
  assert.equal(shuffled.length, original.length);
  assert.deepEqual([...shuffled].sort(), [...original].sort());
  assert.deepEqual([...BRITISH_BANTER_LINES], original);
  assert.ok(SERIOUS_STATUS_LINES.length >= 4);
});
