import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { TransitionFeedbackBundle, TransitionInsightsInput } from '../../src/types/transitionInsights.ts';
import { analyzeTransition } from '../../src/services/transitionInsights/index.ts';
import { adaptTransitionContext } from '../../src/services/transitionInsights/contextAdapter.ts';
import { buildTransitionFeedback } from '../../src/services/transitionInsights/feedbackAdapter.ts';
import { transitionRuleset } from '../../src/services/transitionInsights/ruleset.ts';

const fixtures: { cases: { caseId: string; input: TransitionInsightsInput; expectedOutput: { safetyAlertTriggered: boolean } }[] } =
  JSON.parse(readFileSync(new URL('../../skills/transition-insights/examples/sample-cases.json', import.meta.url), 'utf8'));
const period = { startDate: '2026-09-07', endDate: '2026-09-13' };
const message = '最近作業常寫到半夜，早上睡不飽。我想先調整時間。';

function education(bundle: TransitionFeedbackBundle) {
  assert.equal(bundle.mode, 'education');
  return bundle;
}

function fromSources(source: Parameters<typeof adaptTransitionContext>[0]) {
  const { analysisInput, feedbackContext } = adaptTransitionContext(source);
  return buildTransitionFeedback(analyzeTransition(analysisInput), feedbackContext);
}

for (const example of fixtures.cases) {
  test('feedback ' + example.caseId, () => {
    const analysis = analyzeTransition(example.input);
    const result = buildTransitionFeedback(analysis);
    assert.equal(result.trace.rulesVersion, analysis.rulesVersion);
    assert.deepEqual(result.trace.ruleTrace, analysis.ruleTrace);
    assert.deepEqual(result.trace.matchedTheories, analysis.matchedTheories);
    assert.equal(result.trace.researchStatisticsUsed, false);
    assert.deepEqual(result, buildTransitionFeedback(analysis));
    if (example.expectedOutput.safetyAlertTriggered) {
      assert.equal(result.mode, 'safety');
      assert.deepEqual(result.safetyAlert, analysis.safetyAlert);
      assert.equal(result.forRadarDashboard, undefined);
      assert.equal(result.forWeeklyReport, undefined);
      return;
    }
    const normal = education(result);
    assert.ok(normal.forRadarDashboard.microTasks.length >= 1);
    assert.ok(normal.forRadarDashboard.microTasks.length <= 2);
    assert.ok(normal.forRadarDashboard.microTasks.every(task => task.optional));
    assert.match(normal.forRadarDashboard.nonDiagnosticReminder, /晚點做/);
    assert.equal(normal.forCompanion.empathyOpening, analysis.analysisMode === 'deterministic_only' && analysis.empathyOpening);
    assert.match(normal.forCompanion.openQuestion, /？$/u);
    assert.ok(normal.forCompanion.supportStrategies.length <= 2);
    assert.equal(normal.forWeeklyReport.parentSupport.status, 'withheld');
    assert.equal(normal.forWeeklyReport.studentFeedback.recordStatus, 'not_provided');
  });
}

test('confirmed local dates include only evidence within the explicit period', () => {
  const result = education(fromSources({
    studentText: message, period,
    records: {
      provenance: 'verified_real',
      logs: [
        { source: 'custom', dimension: 'time', timestamp: '2026-09-07' },
        { source: 'task', dimension: 'homework', timestamp: '18:00', occurredOn: '2026-09-13' },
        { source: 'custom', dimension: 'comprehension', timestamp: '2026-09-14' },
        { source: 'custom', dimension: 'social', timestamp: '今天 19:20' },
      ],
      checkedStarterItems: ['bag-stationery'],
    },
  }));
  const weekly = result.forWeeklyReport.studentFeedback;
  assert.equal(weekly.recordStatus, 'in_period');
  assert.deepEqual(weekly.period, period);
  assert.equal(weekly.actionEvidence.length, 2);
  assert.match(weekly.actionEvidence[0], /安排時間/);
  assert.match(weekly.actionEvidence[1], /作業/);
  assert.doesNotMatch(weekly.actionEvidence.join(), /卡住|求助|清單/);
  assert.match(result.forRadarDashboard.adaptationFocus, /休息/);
});

test('clock-only, relative, out-of-range and invalid dates cannot establish a reporting period', () => {
  for (const timestamp of ['08:55', '今天 08:55', '昨天', '2026-09-06', '2026-02-31']) {
    const result = education(fromSources({
      period, records: { provenance: 'verified_real', logs: [{ timestamp, source: 'custom', dimension: 'time' }] },
    }));
    assert.equal(result.forWeeklyReport.studentFeedback.recordStatus, 'unscoped');
    assert.equal(result.forWeeklyReport.studentFeedback.period, undefined);
  }
  const checklist = education(fromSources({ records: { provenance: 'verified_real', checkedStarterItems: ['bag'] }, period }));
  assert.equal(checklist.forWeeklyReport.studentFeedback.recordStatus, 'unscoped');
  assert.deepEqual(checklist.forWeeklyReport.studentFeedback.actionEvidence, ['新生準備清單有勾選紀錄。']);
});

test('confirmed empty, unprovided, demo and AI-only log batches stay distinct', () => {
  const confirmed = education(fromSources({ records: { provenance: 'verified_real', logs: [], tasks: [] } }));
  assert.equal(confirmed.forWeeklyReport.studentFeedback.recordStatus, 'empty');
  const missing = education(fromSources({}));
  assert.equal(missing.forWeeklyReport.studentFeedback.recordStatus, 'not_provided');
  const demo = education(fromSources({
    records: { provenance: 'unverified_or_demo', logs: [{ source: 'custom', dimension: 'time', timestamp: '2026-09-08' }] },
    period,
  }));
  assert.deepEqual(demo.forWeeklyReport.studentFeedback, missing.forWeeklyReport.studentFeedback);
  const ai = education(fromSources({ records: { provenance: 'verified_real', tasks: [],
    logs: [{ source: 'ai', dimension: 'resilience', timestamp: '2026-09-08' }] } }));
  assert.equal(ai.forWeeklyReport.studentFeedback.recordStatus, 'not_provided');
});

test('granted sharing is limited to one approved matching topic and withheld carries no private details', () => {
  const plain = education(fromSources({ studentText: message })).forWeeklyReport.parentSupport;
  const matching = education(fromSources({
    studentText: message, sharingScopeId: 'case-a', parentSharing: { status: 'granted', approvedFocus: 'time', scopeId: 'case-a' },
  })).forWeeklyReport.parentSupport;
  const unrelated = education(fromSources({
    studentText: message, sharingScopeId: 'case-a', parentSharing: { status: 'granted', approvedFocus: 'social', scopeId: 'case-a' },
  })).forWeeklyReport.parentSupport;
  assert.equal(plain.status, 'withheld');
  assert.equal(plain.shareableSummary, undefined);
  assert.deepEqual(unrelated, plain);
  assert.equal(matching.status, 'granted');
  assert.equal(matching.shareableSummary.approvedFocus, 'time');
  assert.deepEqual(Object.keys(matching.shareableSummary), ['approvedFocus', 'supportFocus', 'homeStrategy', 'encouragement', 'reminder']);
  assert.doesNotMatch(JSON.stringify(matching), /半夜|睡不飽|紀錄|ruleId/);
});

test('urgent safety guidance is unchanged by sharing authorization', () => {
  const studentText = '同學一直威脅我，不准我告訴老師。';
  const withheld = fromSources({ studentText });
  const granted = fromSources({ studentText, sharingScopeId: 'case-a', parentSharing: { status: 'granted', approvedFocus: 'time', scopeId: 'case-a' } });
  assert.deepEqual(withheld, granted);
  assert.equal(granted.mode, 'safety');
  assert.equal(granted.forWeeklyReport, undefined);
  assert.equal(granted.forRadarDashboard, undefined);
  assert.match(granted.safetyAlert.guidance, /可信任的成人/);
  assert.match(granted.forCompanion.adultHelpOpening, /安全/);
  assert.ok(!JSON.stringify(granted).includes(studentText));
});

test('AI guesses and unconfirmed recognition remain pending until student confirmation', () => {
  const vision = { sceneType: 'exam' as const, summary: '好多科段考', caution: '', actions: ['查看考程', '確認考題'] };
  const speech = '常常拖延到半夜，睡不飽。';
  const pending = adaptTransitionContext({
    vision: { confirmation: 'pending_confirmation', value: vision },
    speech: { confirmation: 'pending_confirmation', value: speech },
  });
  assert.equal(pending.analysisInput.crossSkillSignals?.visionScene, undefined);
  assert.equal(pending.analysisInput.studentContext?.latestStudentInput, undefined);
  assert.deepEqual(pending.feedbackContext.signals, {
    text: 'missing', vision: 'pending_confirmation', speech: 'pending_confirmation',
  });
  const response = education(buildTransitionFeedback(analyzeTransition(pending.analysisInput), pending.feedbackContext));
  assert.deepEqual(response.trace.ruleTrace, []);
  assert.match(response.forCompanion.openQuestion, /待確認/);
  assert.doesNotMatch(JSON.stringify(response), /好多科段考|拖延到半夜/);
  const confirmed = adaptTransitionContext({
    vision: { confirmation: 'student_confirmed', value: vision },
    speech: { confirmation: 'student_confirmed', value: speech },
  });
  assert.equal(confirmed.analysisInput.studentContext?.inputSource, 'speech_transcript');
  assert.equal(confirmed.analysisInput.crossSkillSignals?.visionScene?.sceneType, 'exam');
  const typed = adaptTransitionContext({ studentText: message, speech: { confirmation: 'student_confirmed', value: speech } });
  assert.equal(typed.analysisInput.studentContext?.inputSource, 'text');
});

test('no raw record text, media, identity or unexpected period metadata are forwarded', () => {
  const sentinel = 'mock-student@example.invalid';
  const raw = { source: 'custom' as const, dimension: 'time' as const, timestamp: '2026-09-07', text: sentinel };
  const source = {
    studentText: sentinel + ' ' + message, period: { ...period, studentName: sentinel },
    records: { provenance: 'verified_real' as const, logs: [raw] },
    sharingScopeId: 'case-a',
    parentSharing: { status: 'granted' as const, approvedFocus: 'time' as const, scopeId: 'case-a', audio: sentinel },
  };
  assert.ok(!JSON.stringify(fromSources(source)).includes(sentinel));
  assert.ok(!JSON.stringify(adaptTransitionContext(source).feedbackContext).includes(sentinel));
});

test('deterministic projection works without network and leaves deeply frozen inputs and radar scores untouched', t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('Cannot use network'); });
  const input = structuredClone(fixtures.cases[1].input);
  const analysis = analyzeTransition(input);
  const context = adaptTransitionContext({ studentText: message, period }).feedbackContext;
  const baseline = structuredClone({ input, analysis, context });
  function freeze(value: unknown) {
    if (value && typeof value === 'object') {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
  }
  freeze(input); freeze(analysis); freeze(context);
  assert.deepEqual(buildTransitionFeedback(analysis, context), buildTransitionFeedback(analysis, context));
  assert.deepEqual({ input, analysis, context }, baseline);
  assert.equal(fetch.mock.callCount(), 0);
});

test('public schema keeps the legacy definitions and describes closed, separate feedback branches', () => {
  const schema = JSON.parse(readFileSync(new URL('../../skills/transition-insights/assets/output-contract.schema.json', import.meta.url), 'utf8'));
  assert.ok(schema.$defs.TransitionInsightsOutput);
  const [educationBranch, safetyBranch] = schema.$defs.TransitionFeedbackBundle.oneOf;
  assert.equal(educationBranch.properties.mode.const, 'education');
  assert.equal(safetyBranch.properties.mode.const, 'safety');
  assert.equal(safetyBranch.additionalProperties, false);
  assert.equal(safetyBranch.properties.forWeeklyReport, undefined);
  assert.equal(safetyBranch.properties.forRadarDashboard, undefined);
  assert.equal(schema.$defs.TransitionFeedbackTrace.properties.researchStatisticsUsed.const, false);
  const [withheld] = schema.$defs.TransitionParentSupportFeedback.oneOf;
  assert.equal(withheld.properties.shareableSummary, undefined);
  assert.deepEqual(schema.$defs.TransitionTheoryId.enum, [...transitionRuleset.theories]);
  assert.deepEqual(schema.$defs.TransitionRuleId.enum, Object.keys(transitionRuleset.ruleOwners));
  const [safetyCore, educationCore] = schema.$defs.TransitionCoreAnalysis.oneOf;
  assert.equal(safetyCore.properties.supportActions.maxItems, 0);
  assert.equal(safetyCore.properties.ruleTrace.items.properties.ruleId.const, 'rule-safety-crisis-override');
  assert.equal(educationCore.properties.safetyAlert.properties.triggered.const, false);
  assert.deepEqual(schema.$defs.TransitionFeedbackContext.properties.parentSharing.oneOf[1].required,
    ['status', 'approvedFocus', 'scopeId']);
  const signal = schema.$defs.TransitionCoreInput.properties.crossSkillSignals.properties.companionContext;
  assert.equal(signal.oneOf[1].properties.recognitionSafetyCheck.const, true);

});

test('withdrawal and a new context invalidate sharing even when the next analysis has the same focus', () => {
  const scope = 'synthetic-context-a';
  const grant = { status: 'granted', approvedFocus: 'time', scopeId: scope } as const;
  const analyzeParent = (source: Parameters<typeof adaptTransitionContext>[0]) =>
    education(fromSources(source)).forWeeklyReport.parentSupport;
  const first = analyzeParent({ studentText: message, sharingScopeId: scope, parentSharing: grant });
  assert.equal(first.status, 'granted');
  assert.doesNotMatch(JSON.stringify(first), /synthetic-context-a/);
  const revoked = analyzeParent({ studentText: message, sharingScopeId: scope, parentSharing: { status: 'withheld' } });
  assert.equal(revoked.status, 'withheld');
  assert.ok(revoked.generalSupport);
  assert.equal(revoked.shareableSummary, undefined);
  assert.equal(first.status, 'granted', 'historical objects remain snapshots and must be discarded by the UI');
  assert.deepEqual(analyzeParent({ studentText: message, sharingScopeId: scope }), revoked);
  const nextText = '社團後時間不夠，常常作業做到睡眠不足。';
  assert.deepEqual(analyzeParent({ studentText: nextText, sharingScopeId: 'synthetic-context-b', parentSharing: grant }), revoked);
  assert.deepEqual(analyzeParent({ studentText: nextText, parentSharing: grant }), revoked);
});

test('pending speech or vision safety clues pause education without promoting recognition to fact', () => {
  const speech = '我現在就要傷害自己。';
  const vision = '同學一直威脅我，不准告訴老師。';
  const examText = '好多科段考，不知道從哪裡開始。';
  const sources = [
    { speech: { confirmation: 'pending_confirmation', value: speech } },
    { vision: { confirmation: 'pending_confirmation', value: { sceneType: 'contact', summary: vision, caution: '', actions: [] } } },
  ] satisfies Parameters<typeof adaptTransitionContext>[0][];
  for (const source of sources) {
    const { analysisInput, feedbackContext } = adaptTransitionContext({ studentText: examText, ...source });
    const serializedInput = JSON.stringify(analysisInput);
    assert.ok(!serializedInput.includes(speech) && !serializedInput.includes(vision));
    assert.deepEqual(analysisInput.crossSkillSignals?.companionContext, { recognitionSafetyCheck: true });
    assert.equal(analysisInput.studentContext?.latestStudentInput, examText);
    const result = buildTransitionFeedback(analyzeTransition(analysisInput), feedbackContext);
    assert.equal(result.mode, 'safety');
    assert.equal(result.safetyAlert.severity, 'check_in');
    assert.match(result.safetyAlert.guidance, /確認.*安全.*可信任的成人/);
    assert.deepEqual(result.trace.ruleTrace.map(trace => trace.ruleId), ['rule-safety-crisis-override']);
    assert.equal(result.forWeeklyReport, undefined);
    assert.equal(result.forRadarDashboard, undefined);
    assert.doesNotMatch(JSON.stringify(result), /傷害自己|不准告訴老師|集點|心理診斷/);
  }
  const confirmed = fromSources({ speech: { confirmation: 'student_confirmed', value: speech } });
  assert.equal(confirmed.mode, 'safety');
  assert.equal(confirmed.safetyAlert.severity, 'immediate_danger');
});

test('real checklist and task evidence describes recorded actions without a grade or growth claim', () => {
  const response = education(fromSources({
    records: { provenance: 'verified_real', checkedStarterItems: ['bag'],
      tasks: [{ dimension: 'homework', completed: true }] },
    vision: { confirmation: 'pending_confirmation', value: {
      sceneType: 'schedule', summary: '可能已完成所有作業', caution: '', actions: [],
    } },
  }));
  const weekly = response.forWeeklyReport.studentFeedback;
  assert.equal(weekly.recordStatus, 'unscoped');
  assert.equal(weekly.actionEvidence.length, 2);
  assert.match(weekly.actionEvidence.join(), /任務有完成紀錄.*清單有勾選紀錄/);
  assert.doesNotMatch(JSON.stringify(weekly), /完成所有作業|能力已提升|本週提升|心理量表/);
});
