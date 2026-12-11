import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import type { ProgressLogEntry } from '../../src/types/village.ts';
import {
  isCompletedActionDate, localCalendarDate, readChecklistEvidence,
  selectWeeklyActionRecords, updateChecklistEvidence,
} from '../../src/services/transitionInsights/actionEvidence.ts';
import { analyzeCompanionVision } from '../../src/services/transitionInsights/companionIntegration.ts';
import { authorizedWeeklyShareText, generateTransitionWeeklyReport, weeklyShareGrant } from '../../src/services/transitionInsights/weeklyReportIntegration.ts';

const mockToday = new Date(2026, 8, 9, 0, 1);
const log: ProgressLogEntry = { id: 'synthetic', timestamp: '08:00', text: '虛構內容', dimension: 'time', points: 4, source: 'custom' };

test('local calendar date follows the timezone across midnight and rejects invalid or future dates', () => {
  const module = new URL('../../src/services/transitionInsights/actionEvidence.ts', import.meta.url).href;
  for (const [zone, good] of [['Pacific/Kiritimati', '2026-09-10'], ['America/Los_Angeles', '2026-09-09']]) {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e',
      'import {localCalendarDate} from ' + JSON.stringify(module) + '; console.log(localCalendarDate(new Date("2026-09-09T10:01:00Z")));'],
    { env: { TZ: zone, PATH: process.env.PATH }, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), good);
  }
  assert.equal(localCalendarDate(mockToday), '2026-09-09');
  for (const date of ['2026-09-10', '2026-02-30', '今天 08:00', '08:00', undefined]) {
    assert.equal(isCompletedActionDate(date, mockToday), false);
  }
});

test('checklist only restores active valid evidence, deduplicates and handles removal and recheck', () => {
  assert.deepEqual(readChecklistEvidence(null, '["old"]', mockToday), []);
  assert.deepEqual(readChecklistEvidence('broken', '["a"]', mockToday), []);
  assert.deepEqual(readChecklistEvidence('[null,{"itemId":"a","occurredOn":"2026-09-10"}]', '["a"]', mockToday), []);
  const original = updateChecklistEvidence([], 'a', true, mockToday);
  const repeated = updateChecklistEvidence(original, 'a', true, mockToday);
  assert.deepEqual(repeated, [{ itemId: 'a', occurredOn: '2026-09-09' }]);
  assert.deepEqual(readChecklistEvidence(JSON.stringify(repeated), '[]', mockToday), []);
  assert.deepEqual(readChecklistEvidence(JSON.stringify(repeated), '["a","old"]', mockToday), repeated);
  const removed = updateChecklistEvidence(repeated, 'a', false, mockToday);
  assert.deepEqual(removed, []);
  assert.deepEqual(updateChecklistEvidence(removed, 'a', true, new Date(2026, 8, 10)), [{ itemId: 'a', occurredOn: '2026-09-10' }]);
});

test('weekly projection excludes old, demo, AI and unconfirmed logs without mutating them', () => {
  const entries: ProgressLogEntry[] = [
    log,
    { ...log, occurredOn: '2026-09-09' },
    { ...log, source: 'task', evidenceOrigin: 'student_self_report', occurredOn: '2026-09-09' },
    { ...log, source: 'ai', evidenceOrigin: 'student_self_report', occurredOn: '2026-09-09' },
    { ...log, evidenceOrigin: 'student_self_report', occurredOn: '2026-09-10' },
  ];
  const before = structuredClone(entries);
  assert.equal(selectWeeklyActionRecords(entries, [], mockToday), undefined);
  assert.deepEqual(entries, before);
  const dated = { ...log, evidenceOrigin: 'student_self_report' as const, occurredOn: '2026-09-09' };
  const records = selectWeeklyActionRecords([...entries, dated], [{ itemId: 'a', occurredOn: '2026-09-09' }], mockToday);
  assert.ok(records);
  assert.deepEqual(records.logs, [{ dimension: 'time', source: 'custom', occurredOn: '2026-09-09' }]);
  assert.deepEqual(records.datedStarterItems, [{ occurredOn: '2026-09-09' }]);
  assert.doesNotMatch(JSON.stringify(records), /虛構內容|points|itemId|08:00/);
  const report = (date: string, scopeId: string) => generateTransitionWeeklyReport({
    reflection: '事情寫到半夜，時間不夠。', scopeId, records,
    period: { startDate: date, endDate: date },
  });
  const inPeriod = report('2026-09-09', 'before');
  const outside = report('2026-09-08', 'after');
  assert.equal(inPeriod.feedback.mode, 'education');
  assert.equal(inPeriod.feedback.forWeeklyReport.studentFeedback.recordStatus, 'in_period');
  assert.equal(inPeriod.feedback.forWeeklyReport.studentFeedback.actionEvidence.length, 2);
  assert.equal(outside.feedback.mode, 'education');
  assert.equal(outside.feedback.forWeeklyReport.studentFeedback.recordStatus, 'unscoped');
  const grant = weeklyShareGrant(inPeriod, 'time');
  assert.ok(authorizedWeeklyShareText(inPeriod, 'time', grant));
  assert.equal(authorizedWeeklyShareText(outside, 'time', grant), undefined);
});

test('vision summary waits for confirmation, except pending safety must interrupt; no image metadata becomes evidence', () => {
  const mock = { sceneType: 'exam' as const, summary: '多科段考', caution: '', actions: ['確認考程', '圈出範圍'],
    image: 'not-a-real-image', fileName: 'private.png' };
  assert.equal(analyzeCompanionVision(mock, 'treehole', 'pending_confirmation'), undefined);
  const ordinary = analyzeCompanionVision(mock, 'treehole', 'student_confirmed');
  assert.equal(ordinary?.mode, 'education');
  assert.equal(ordinary.forWeeklyReport.studentFeedback.recordStatus, 'not_provided');
  assert.doesNotMatch(JSON.stringify(ordinary), /private\.png|not-a-real-image/);
  for (const confirmation of ['pending_confirmation', 'student_confirmed'] as const) {
    const danger = analyzeCompanionVision({ ...mock, summary: '同學一直威脅我不能告訴老師。' }, 'treehole', confirmation);
    assert.equal(danger?.mode, 'safety');
    assert.equal(danger.forRadarDashboard, undefined);
    assert.equal(danger.forWeeklyReport, undefined);
    assert.doesNotMatch(JSON.stringify(danger), /不能告訴老師/);
  }
});
