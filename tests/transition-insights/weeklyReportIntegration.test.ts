import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  authorizedWeeklyShareText, generateTransitionWeeklyReport, isWeeklyPeriod, previewWeeklyShare, weeklyShareGrant,
} from '../../src/services/transitionInsights/weeklyReportIntegration.ts';

const period = { startDate: '2026-09-07', endDate: '2026-09-13' };
const reflection = '最近作業寫到半夜，白天睡不飽。';

test('verified evidence includes both date boundaries and excludes outside, unscoped, and AI records', () => {
  const { feedback } = generateTransitionWeeklyReport({
    reflection, period, scopeId: 'test-1',
    records: {
      provenance: 'verified_real',
      logs: [
        { source: 'task', dimension: 'time', timestamp: '2026-09-07' },
        { source: 'custom', dimension: 'comprehension', timestamp: '17:30', occurredOn: '2026-09-13' },
        { source: 'custom', dimension: 'homework', timestamp: '2026-09-06' },
        { source: 'custom', dimension: 'social', timestamp: '今天 08:30' },
        { source: 'ai', dimension: 'resilience', timestamp: '2026-09-09' },
      ],
    },
  });
  assert.equal(feedback.mode, 'education');
  const weekly = feedback.forWeeklyReport.studentFeedback;
  assert.equal(weekly.recordStatus, 'in_period');
  assert.deepEqual(weekly.period, period);
  assert.equal(weekly.actionEvidence.length, 2);
  assert.match(weekly.actionEvidence.join(), /安排時間.*讀書卡住/);
  assert.doesNotMatch(JSON.stringify(weekly), /本週提升|能力已提升|昨天|今天 08:30/);
});

test('unknown, empty, out-of-period and undated records remain distinct', () => {
  for (const [records, expected] of [
    [undefined, 'not_provided'],
    [{ provenance: 'verified_real', tasks: [], logs: [] }, 'empty'],
    [{ provenance: 'unverified_or_demo', logs: [{ source: 'task', dimension: 'time', timestamp: '2026-09-07' }] }, 'not_provided'],
    [{ provenance: 'verified_real', logs: [{ source: 'custom', dimension: 'time', timestamp: '今天' }] }, 'unscoped'],
    [{ provenance: 'verified_real', logs: [{ source: 'custom', dimension: 'time', timestamp: '2026-09-14' }] }, 'unscoped'],
  ] as const) {
    const { feedback } = generateTransitionWeeklyReport({ period, scopeId: 'test-2', records });
    assert.equal(feedback.mode, 'education');
    assert.equal(feedback.forWeeklyReport.studentFeedback.recordStatus, expected);
    assert.equal(feedback.forWeeklyReport.studentFeedback.period, undefined);
  }
  assert.equal(isWeeklyPeriod({ startDate: '2026-02-31', endDate: '2026-03-02' }), false);
  assert.equal(isWeeklyPeriod({ startDate: period.endDate, endDate: period.startDate }), false);
  assert.equal(isWeeklyPeriod({ startDate: period.startDate, endDate: period.startDate }), true);
});

test('private preview cannot be copied; grants only authorize one matching topic in the current snapshot', () => {
  const first = generateTransitionWeeklyReport({ reflection, period, scopeId: 'test-3' });
  assert.equal(first.feedback.mode, 'education');
  assert.equal(first.feedback.forWeeklyReport.parentSupport.status, 'withheld');
  assert.ok(previewWeeklyShare(first, 'time'));
  assert.equal(previewWeeklyShare(first, 'social'), undefined);
  assert.equal(authorizedWeeklyShareText(first, 'time', undefined), undefined);
  const grant = weeklyShareGrant(first, 'time');
  assert.ok(grant);
  const share = authorizedWeeklyShareText(first, 'time', grant);
  assert.ok(share);
  assert.equal(share.split('\n').length, 3);
  assert.doesNotMatch(share, /半夜|睡不飽|紀錄|ruleId|test-3/);
  assert.equal(authorizedWeeklyShareText(first, 'social', grant), undefined);
  assert.equal(authorizedWeeklyShareText(first, 'time', undefined), undefined);
  const fresh = generateTransitionWeeklyReport({ reflection, scopeId: 'new-context' });
  assert.equal(authorizedWeeklyShareText(fresh, 'time', grant), undefined);
  const newPeriod = generateTransitionWeeklyReport({ reflection, scopeId: 'next-period',
    period: { startDate: '2026-09-14', endDate: '2026-09-20' } });
  assert.equal(authorizedWeeklyShareText(newPeriod, 'time', grant), undefined);
});

test('safety supersedes ordinary reporting, and private input never appears in an output snapshot', () => {
  const privateWords = 'SYNTHETIC-STUDENT@example.invalid';
  const current = generateTransitionWeeklyReport({
    reflection: '同學一直威脅我不能告訴老師。' + privateWords, scopeId: 'test-4',
  });
  assert.equal(current.feedback.mode, 'safety');
  assert.equal(current.feedback.forWeeklyReport, undefined);
  assert.match(current.feedback.safetyAlert.guidance, /可信任的成人/);
  assert.ok(!JSON.stringify(current).includes(privateWords));
  assert.equal(previewWeeklyShare(current, 'time'), undefined);
  assert.equal(authorizedWeeklyShareText(current, 'time', { status: 'granted', approvedFocus: 'time', scopeId: 'test-4' }), undefined);
});
