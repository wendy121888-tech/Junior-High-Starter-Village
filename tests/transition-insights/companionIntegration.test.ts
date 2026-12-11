import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeCompanionTurn, checkCompanionVoiceDraft, formatCompanionFeedback } from '../../src/services/transitionInsights/companionIntegration.ts';

test('confirmed text and voice share rules, preserve traces, and produce local coaching', t => {
  const network = t.mock.method(globalThis, 'fetch', () => { throw Error('No network expected'); });
  for (const [text, expected] of [
    ['生物上課完全聽不懂，我是不是變笨了？', 'rule-mindset-fixed-attribution'],
    ['國小朋友都不同班，我不敢跟別人說話。', 'rule-sel-peer-teacher-help'],
    ['我小考退步，很怕讓爸媽失望。', 'rule-transition-family-expectation'],
  ]) {
    const typed = analyzeCompanionTurn(text, 'socratic', 'text');
    assert.equal(typed.mode, 'education');
    assert.deepEqual(typed, analyzeCompanionTurn(text, 'socratic', 'confirmed_voice'));
    assert.ok(typed.trace.ruleTrace.some(x => x.ruleId === expected));
    assert.ok(typed.trace.matchedTheories.length);
    assert.equal(typed.trace.rulesVersion, '2b.2');
    assert.ok(typed.forCompanion.supportStrategies.length <= 2);
    const reply = formatCompanionFeedback(typed.forCompanion);
    assert.ok(reply.startsWith(typed.forCompanion.empathyOpening));
    assert.ok(reply.includes(typed.forCompanion.openQuestion));
    assert.ok(!reply.includes(text));
  }
  assert.equal(network.mock.callCount(), 0);
});

test('unconfirmed voice returns only a safety check-in, never ordinary feedback', () => {
  assert.equal(checkCompanionVoiceDraft('我這題生物完全看不懂。'), undefined);
  const draft = '我現在就要傷害自己。';
  const pending = checkCompanionVoiceDraft(draft);
  assert.equal(pending?.safetyAlert.severity, 'check_in');
  assert.equal(pending?.forCompanion.recommendedMode, 'adult_referral');
  assert.equal(pending?.forRadarDashboard, undefined);
  assert.equal(pending?.forWeeklyReport, undefined);
  assert.doesNotMatch(JSON.stringify(pending), /我現在就要傷害自己/);
  const confirmed = analyzeCompanionTurn(draft, 'treehole', 'confirmed_voice');
  assert.equal(confirmed.mode, 'safety');
  assert.equal(confirmed.safetyAlert.severity, 'immediate_danger');
});

test('mixed school threat takes priority and the next turn receives no crisis history', () => {
  const crisis = '好多科段考。同學一直威脅我，不准我告訴老師。';
  const blocked = analyzeCompanionTurn(crisis, 'socratic', 'text');
  assert.equal(blocked.mode, 'safety');
  assert.deepEqual(blocked.trace.ruleTrace.map(x => x.ruleId), ['rule-safety-crisis-override']);
  assert.ok(!JSON.stringify(blocked).includes(crisis));
  const next = analyzeCompanionTurn('我今天想聊筆記怎麼整理。', 'socratic', 'text');
  assert.equal(next.mode, 'education');
  assert.doesNotMatch(JSON.stringify(next), /威脅|不准我告訴老師/);
});
