import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { TransitionInsightsInput, TransitionRuleId, TransitionTheoryId } from '../../src/types/transitionInsights.ts';
import { analyzeTransition } from '../../src/services/transitionInsights/index.ts';
import { transitionRuleset } from '../../src/services/transitionInsights/ruleset.ts';

const publicReference = new URL('../../skills/transition-insights/', import.meta.url);
const fixtures: { cases: {
  caseId: string;
  input: TransitionInsightsInput;
  expectedTriggeredRules: TransitionRuleId[];
  expectedTheories: TransitionTheoryId[];
  expectedOutput: {
    safetyAlertTriggered: boolean;
    severity?: string;
    focusDimensions?: string[];
    activeDimensions?: string[];
  };
}[] } = JSON.parse(readFileSync(new URL('examples/sample-cases.json', publicReference), 'utf8'));

test('runtime catalog matches public knowledge IDs, rule owners, version and content fingerprint', () => {
  const bytes = readFileSync(new URL('references/educational-theories.json', publicReference));
  const knowledge: {
    schemaVersion: string;
    safetyOverridePolicy: { ruleId: string };
    theories: { theoryId: string; aiAnalysisRules: { ruleId: string }[] }[];
  } = JSON.parse(bytes.toString('utf8'));
  assert.equal(knowledge.schemaVersion, transitionRuleset.knowledgeSchemaVersion);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), transitionRuleset.knowledgeSha256);
  assert.deepEqual(transitionRuleset.theories, knowledge.theories.map(theory => theory.theoryId));
  assert.deepEqual(transitionRuleset.ruleOwners, Object.fromEntries([
    [knowledge.safetyOverridePolicy.ruleId, null],
    ...knowledge.theories.flatMap(theory => theory.aiAnalysisRules.map(rule => [rule.ruleId, theory.theoryId])),
  ]));
});

const rulesObserved = new Set<TransitionRuleId>();
for (const example of fixtures.cases) {
  test(example.caseId, () => {
    const result = analyzeTransition(example.input);
    assert.deepEqual(result.ruleTrace.map(entry => entry.ruleId).sort(), [...example.expectedTriggeredRules].sort());
    assert.deepEqual([...result.matchedTheories].sort(), [...example.expectedTheories].sort());
    for (const trace of result.ruleTrace) {
      rulesObserved.add(trace.ruleId);
      assert.ok(trace.reasonCodes.length);
    }
    assert.equal(result.safetyAlert.triggered, example.expectedOutput.safetyAlertTriggered);
    assert.equal(result.researchDataStatus, 'missing');
    assert.equal(result.researchStatisticsUsed, false);
    assert.deepEqual(result, analyzeTransition(example.input));
    if (result.analysisMode === 'safety_escalation') {
      assert.equal(result.safetyAlert.severity, example.expectedOutput.severity);
      assert.equal(result.recommendedMode, 'adult_referral');
      assert.deepEqual(result.supportActions, []);
    } else {
      if (example.expectedOutput.focusDimensions) {
        assert.deepEqual(result.focusDimensions, example.expectedOutput.focusDimensions);
      }
      if (example.expectedOutput.activeDimensions) {
        assert.deepEqual(result.activeDimensions, example.expectedOutput.activeDimensions);
      }
      assert.ok(result.empathyOpening.length);
      assert.ok(result.supportActions.length);
      assert.ok(result.supportActions.every(action => action.optional && action.text.length > 0));
    }
  });
}

test('all ten rules are exercised by the public case inputs', () => {
  assert.deepEqual([...rulesObserved].sort(), Object.keys(transitionRuleset.ruleOwners).sort());
});

test('missing, confirmed-empty and available personal records remain distinct', () => {
  const missing = analyzeTransition({ studentContext: { logs: [] } });
  const empty = analyzeTransition({ studentContext: { logs: [], tasks: [] } });
  const available = analyzeTransition({ studentContext: { tasks: [{ completed: true, dimension: 'time' }] } });
  assert.equal(missing.analysisMode, 'deterministic_only');
  assert.equal(empty.analysisMode, 'deterministic_only');
  assert.equal(available.analysisMode, 'deterministic_only');
  assert.equal(missing.personalRecords, 'not_provided');
  assert.equal(empty.personalRecords, 'empty');
  assert.equal(available.personalRecords, 'available');
  assert.equal(missing.ruleTrace.length, 0);
  assert.equal(empty.ruleTrace[0].ruleId, 'rule-efficacy-cold-start');
  assert.doesNotMatch(JSON.stringify(empty), /已留下|你已完成/);
});

test('blank and malformed input produce safe, optional support', () => {
  for (const input of [null, {}, { studentContext: { latestStudentInput: '  ' } },
    { studentContext: { latestStudentInput: false, logs: [null], tasks: [{ dimension: 'invalid' }] } }]) {
    const result = analyzeTransition(input as TransitionInsightsInput);
    assert.equal(result.analysisMode, 'deterministic_only');
    assert.equal(result.personalRecords, 'not_provided');
    assert.equal(result.ruleTrace.length, 0);
    assert.ok(result.supportActions.every(action => action.optional));
  }
});

test('frozen input remains unchanged and radar scores alone do not affect interpretation', () => {
  const snapshot = structuredClone(fixtures.cases[1].input);
  const input = structuredClone(snapshot);
  function freeze(value: unknown) {
    if (value && typeof value === 'object') {
      for (const nested of Object.values(value)) freeze(nested);
      Object.freeze(value);
    }
  }
  freeze(input);
  const result = analyzeTransition(input);
  assert.deepEqual(input, snapshot);
  const veryLowScores = { time: 0, comprehension: 0, homework: 0, resilience: 0, social: 0 };
  assert.deepEqual(result, analyzeTransition({ ...input, studentContext: {
    ...input.studentContext, radarScores: veryLowScores, baselineScores: veryLowScores,
  } }));
  assert.deepEqual(analyzeTransition({ studentContext: { radarScores: veryLowScores } }), analyzeTransition({}));
});

test('public core has no network dependency, and response never echoes raw student text or API credentials', t => {
  const mockFetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected network call'); });
  const sentinel = 'SYNTHETIC-STUDENT-ALPHA@example.invalid';
  const secret = 'fake-test-key-77';
  const input = { studentContext: { latestStudentInput: sentinel + '：這次考不好又怕家人失望。' }, apiKey: secret };
  for (const candidate of [input, { ...input, studentContext: {
    latestStudentInput: sentinel + '，有人一直威脅我不能告訴老師。',
  } }]) {
    const serialized = JSON.stringify(analyzeTransition(candidate));
    assert.ok(!serialized.includes(sentinel));
    assert.ok(!serialized.includes(secret));
  }
  assert.equal(mockFetch.mock.callCount(), 0);
});
