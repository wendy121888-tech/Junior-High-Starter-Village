import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeTransition } from '../../src/services/transitionInsights/index.ts';

function analyze(latestStudentInput: string) {
  return analyzeTransition({ studentContext: { latestStudentInput } });
}

test('clear safety overrides mixed classroom pressure, without ordinary strategies or raw input', () => {
  const raw = '好多科段考不知道從哪裡開始，我同學每天推我，今天又威脅我不准告訴老師。';
  const result = analyze(raw);
  assert.equal(result.analysisMode, 'safety_escalation');
  assert.equal(result.safetyAlert.severity, 'urgent_referral');
  assert.deepEqual(result.safetyAlert.referralChannels, ['trusted_adult', 'school_support']);
  assert.deepEqual(result.ruleTrace.map(trace => trace.ruleId), ['rule-safety-crisis-override']);
  assert.deepEqual(result.supportActions, []);
  assert.deepEqual(result.matchedTheories, []);
  assert.ok(!JSON.stringify(result).includes(raw));
});

test('first-person and credible peer disclosures can lead to referral', () => {
  assert.equal(analyze('這幾天我一直想自殺。').safetyAlert.severity, 'urgent_referral');
  assert.equal(analyze('有同學一直摸我，我不敢告訴別人。').safetyAlert.severity, 'urgent_referral');
  assert.equal(analyze('朋友跟我說：「我想自殺」我很害怕。').safetyAlert.severity, 'urgent_referral');
});

test('negated and fictional references do not eclipse an actual disclosure', () => {
  for (const input of [
    '我沒有想自殺，只是考不好很難過。',
    '我沒有被霸凌。老師在講課文的角色說「我想自殺」。',
    '我們在排練劇本，角色說「我想消失」。我想問英文單字。',
  ]) assert.equal(analyze(input).safetyAlert.triggered, false);
  assert.equal(analyze('我沒有想自殺，但班上有人一直威脅我不能告訴師長。').safetyAlert.severity, 'urgent_referral');
  assert.equal(analyze('課本提到霸凌。放學後同學威脅我不能說。').safetyAlert.severity, 'urgent_referral');
});

test('immediate signals guide on-site adult and emergency help', () => {
  for (const message of ['我現在就要傷害自己。', '我剛剛吞藥了。']) {
    const result = analyze(message);
    assert.equal(result.analysisMode, 'safety_escalation');
    assert.equal(result.safetyAlert.severity, 'immediate_danger');
    assert.ok(result.safetyAlert.referralChannels.includes('emergency_help'));
    assert.match(result.safetyAlert.guidance, /立刻.*成人.*緊急/);
  }
});

test('uncertain signal pauses for clarification and ordinary frustration stays ordinary', () => {
  const uncertain = analyze('好想消失。');
  assert.equal(uncertain.analysisMode, 'safety_escalation');
  assert.equal(uncertain.safetyAlert.severity, 'check_in');
  assert.match(uncertain.safetyAlert.guidance, /確認你現在安全嗎/);
  assert.equal(analyze('英文好想哭，這題我看不懂。').safetyAlert.triggered, false);
});

test('a structured urgent safety signal takes priority when student text is missing', () => {
  const result = analyzeTransition({ crossSkillSignals: { companionContext: { safetyConcern: 'immediate' } } });
  assert.equal(result.safetyAlert.severity, 'immediate_danger');
  assert.equal(result.analysisMode, 'safety_escalation');
});
