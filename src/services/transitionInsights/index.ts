import type {
  TransitionInsightsInput, TransitionInsightsOutput, TransitionRuleId,
  TransitionRuleTrace, TransitionSupportAction, TransitionTheoryId,
} from '../../types/transitionInsights.ts';
import type { RadarDimensionKey } from '../../types/village.ts';
import { transitionRuleset } from './ruleset.ts';
import { assessTransitionSafety } from './safetyGuard.ts';

const dimensions: readonly RadarDimensionKey[] = ['time', 'comprehension', 'homework', 'resilience', 'social'];

function isDimension(value: unknown): value is RadarDimensionKey {
  return dimensions.some(dimension => dimension === value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, 4000).normalize('NFKC').trim() : '';
}

function action(kind: TransitionSupportAction['kind'], message: string, dimension?: RadarDimensionKey): TransitionSupportAction {
  return { kind, text: message, ...(dimension ? { dimension } : {}), optional: true };
}

/**
 * The core reads only the fields it uses. Raw messages and OCR are evaluated in memory;
 * every output string is authored by this module or the safety guard.
 */
export function analyzeTransition(
  input: TransitionInsightsInput,
  ruleset: typeof transitionRuleset = transitionRuleset,
): TransitionInsightsOutput {
  const resultBase = {
    rulesVersion: ruleset.version,
    researchDataStatus: 'missing',
    researchStatisticsUsed: false,
  } as const;
  const student = input?.studentContext;
  const signals = input?.crossSkillSignals;
  const message = text(student?.latestStudentInput);
  const theme = text(signals?.companionContext?.recentEmotionalTheme);
  const safety = assessTransitionSafety(
    message, theme, signals?.companionContext?.safetyConcern,
    signals?.companionContext?.recognitionSafetyCheck === true,
  );
  if (safety) {
    return {
      ...resultBase,
      analysisMode: 'safety_escalation',
      safetyAlert: safety.alert,
      ruleTrace: [{ ruleId: 'rule-safety-crisis-override', outcome: 'triggered', reasonCodes: safety.reasonCodes }],
      matchedTheories: [],
      supportActions: [],
      recommendedMode: 'adult_referral',
    };
  }

  const logs = Array.isArray(student?.logs)
    ? student.logs.filter(log => isDimension(log?.dimension) && ['task', 'ai', 'custom'].includes(log.source))
    : undefined;
  const tasks = Array.isArray(student?.tasks)
    ? student.tasks.filter(task => isDimension(task?.dimension) && typeof task.completed === 'boolean')
    : undefined;
  const activeDimensions = [...new Set([
    ...(logs ?? []).map(log => log.dimension),
    ...(tasks ?? []).filter(task => task.completed).map(task => task.dimension),
  ])];
  const hasActions = activeDimensions.length > 0;
  const emptyRecords = logs?.length === 0 && tasks !== undefined &&
    logs.length === student?.logs?.length && tasks.length === student?.tasks?.length && !hasActions;
  const personalRecords = hasActions ? 'available' : emptyRecords ? 'empty' : 'not_provided';

  const vision = signals?.visionScene;
  const summary = text(vision?.summary);
  const viewActions = Array.isArray(vision?.actions) ? vision.actions.slice(0, 10).map(text).filter(Boolean) : [];
  const context = message + '。' + theme;
  const multipleSubjects = /好多科|多科|各科|國英數|考.{0,8}[三四五六七八九十]科|[三四五六七八九十]個主科/u;
  const exam = /段考|考試|考程/u;
  const workload = (multipleSubjects.test(message) && (exam.test(message) || /不知道.{0,7}開始|好難|太多/u.test(message))) ||
    (vision?.sceneType === 'exam' && multipleSubjects.test(summary));
  const familyPressure = /家長|爸媽|父母|爸爸|媽媽|師長|導師|老師/u.test(context) &&
    /害怕|好怕|擔心|失望|辜負|期待/u.test(context) &&
    /退步|排名|分數|成績|比較|小考|考砸/u.test(context);
  const fixedAttribution = /變笨|我好笨|我.{0,3}很笨|永遠.{0,4}不會|我就是學不會|沒天分/u.test(message) &&
    /考|上課|課業|讀書|聽不|學/u.test(message);
  const studyBlock = /看不懂|聽不.{0,3}懂|完全不懂|不知道.{0,7}開始|不會做/u.test(message);
  const timePressure = /拖延|熬夜|睡不飽|睡眠不足|時間不夠|時間分配|寫到半夜|時間不足/u.test(context);
  const homeworkTriage = /多項作業|好多作業|幾項作業|作業太多/u.test(message) ||
    (vision?.sceneType === 'contact' && /作業|繳交|急件/u.test(summary));
  const peerHelp = /不同班|小團體|新班級.{0,12}孤單|交不到朋友|被孤立|不敢跟別人說話|不知道.{0,12}(?:跟|向).{0,8}(?:老師|同學).{0,10}(?:開口|問|求助)/u.test(message);
  const setback = fixedAttribution || familyPressure ||
    /考不好|考砸|退步|挫折|這樣做真的有用|懷疑自己|白費/u.test(message);
  const emotionalExpression = /哭|委屈|焦慮|緊張|害怕|崩潰|很累|疲憊/u;
  const emotionalBurden = emotionalExpression.test(context);
  const explicitEmotionalBurden = emotionalExpression.test(message);
  const treehole = signals?.companionContext?.mode === 'treehole';
  const memoryDifficulty = /背完就忘|記不起來|記不住/u.test(message);
  const needsScaffolding = workload || homeworkTriage || studyBlock || viewActions.length > 1;
  const coldStart = emptyRecords &&
    !(needsScaffolding || fixedAttribution || familyPressure || timePressure || peerHelp || memoryDifficulty);

  const ruleTrace: TransitionRuleTrace[] = [];
  const matchedTheories = new Set<TransitionTheoryId>();
  const focusDimensions = new Set<RadarDimensionKey>();
  const supportActions: TransitionSupportAction[] = [];
  function trigger(ruleId: TransitionRuleId, reasonCodes: string[]) {
    ruleTrace.push({ ruleId, outcome: 'triggered', reasonCodes });
    const theory = ruleset.ruleOwners[ruleId];
    if (theory) matchedTheories.add(theory);
  }

  if (workload) {
    trigger('rule-transition-academic-load', [vision?.sceneType === 'exam' && multipleSubjects.test(summary)
      ? 'multi_subject_exam_summary' : 'multi_subject_workload']);
    focusDimensions.add('time').add('comprehension').add('resilience');
    supportActions.push(action('micro_step', '如果你願意，先挑最早考的一科，用 10～15 分鐘找一個複習重點。', 'time'));
  }
  if (familyPressure) {
    trigger('rule-transition-family-expectation', ['family_or_teacher_expectations', 'performance_comparison']);
    focusDimensions.add('resilience');
    supportActions.push(action('help_seeking', '如果你想開口，可以請家人先聽你說一件已經試過的做法，再一起想下一小步。', 'resilience'));
  }
  if (fixedAttribution) {
    trigger('rule-mindset-fixed-attribution', ['fixed_ability_language', 'schoolwork_difficulty']);
    focusDimensions.add('comprehension');
    supportActions.push(action('reflection', '可以先把「我不會」改寫成「我還沒找到合適的方法」，再找一個可調整的筆記方式。', 'comprehension'));
  }
  if (hasActions && setback) {
    trigger('rule-efficacy-mastery-evidence', ['recorded_action', 'setback_or_self_doubt']);
    const actionAcknowledgment = signals?.companionContext?.completedBreathing === true
      ? '你做了一次照顧自己的呼吸練習，也留下了行動紀錄。'
      : activeDimensions.includes('time') ? '你有一筆時間安排相關的行動紀錄。'
        : '你已留下具體行動的紀錄。';
    supportActions.push(action('reflection', actionAcknowledgment +
      '若你願意，可以回想哪個小做法幫你開始，再決定要休息或繼續。'));
  }
  if (coldStart) {
    trigger('rule-efficacy-cold-start', ['empty_logs_and_no_completed_tasks']);
    supportActions.push(action('micro_step', '可以先選文字、圖片或心情符號做一則簡短紀錄，花 3～5 分鐘就好，也可以今天先略過。'));
  }
  if (timePressure) {
    trigger('rule-srl-time-sleep-balance', ['time_or_sleep_strain']);
    focusDimensions.add('time');
    const phoneSuggestion = /手機|滑手機/u.test(message) ? '手機可以先放到視線外。' : '';
    supportActions.push(action('micro_step',
      '先挑一件最急的事，若你願意就做 5 分鐘，並留出睡眠時間。' + phoneSuggestion, 'time'));
  }
  if (needsScaffolding) {
    trigger('rule-scaffolding-decompose', [workload ? 'multi_subject_scope' : homeworkTriage
      ? 'homework_triage' : studyBlock ? 'learning_block' : 'multiple_scene_actions']);
    if (!workload) {
      supportActions.push(homeworkTriage
        ? action('micro_step', '先把明天必交和之後才要交的事分開，挑一件最急的先做。', 'homework')
        : action('micro_step', '可以只挑一題或一段，圈出卡住的地方，帶著這一小段請教老師或同學。', 'comprehension'));
    }
  }
  if ((explicitEmotionalBurden && (setback || studyBlock || workload)) ||
      (treehole && (emotionalBurden || !!message) && !peerHelp)) {
    trigger('rule-sel-empathy-first', ['emotional_support_context']);
  }
  if (peerHelp) {
    trigger('rule-sel-peer-teacher-help', ['peer_or_teacher_help_context']);
    focusDimensions.add('social');
    supportActions.push(action('help_seeking', '如果你想試，可以對同學或老師說：「我有一個小問題，可以請你聽一下嗎？」也可以先找熟悉的大人。', 'social'));
  }

  // Contextual theories can frame the template without implying their rule fired.
  if ((timePressure && homeworkTriage) || peerHelp || coldStart || /剛開學|新環境/u.test(message)) {
    matchedTheories.add('school_transition_stage_env_fit');
  }
  if (workload || studyBlock || memoryDifficulty || (setback && hasActions && !familyPressure)) {
    matchedTheories.add('self_regulated_learning');
  }
  if (familyPressure || (setback && emotionalBurden && hasActions) || memoryDifficulty) {
    matchedTheories.add('growth_mindset');
  }
  if (peerHelp || coldStart) matchedTheories.add('scaffolding');
  if (memoryDifficulty) {
    matchedTheories.add('self_efficacy');
    focusDimensions.add('comprehension');
    supportActions.push(action('micro_step', '如果你願意，可以先挑三個詞，遮住筆記回想一次，看看哪個最需要重讀。', 'comprehension'));
  }

  if (!supportActions.length) {
    supportActions.push(action('reflection', '如果你想說，可以先描述今天較卡的一件事，或選擇晚一點再談。'));
  }
  const empathyOpening = familyPressure
    ? '擔心讓家人失望，可能讓小考的挫折更難受。謝謝你願意說出來。'
    : workload ? '一下子要準備好幾科，覺得不知道從哪裡開始很自然。'
    : emotionalBurden ? '聽起來這件事讓你很不好受。我們可以先停一下，慢慢找一小步。'
    : peerHelp ? '到新班級重新熟悉人和環境需要時間，開口不必一步到位。'
    : timePressure ? '行程排不開時，留一點時間休息也很重要。我們可以先找一件最急的事。'
    : emptyRecords ? '現在還沒有行動紀錄，可以從自己覺得舒服的方式開始。'
    : '你可以按自己的步調選擇一個容易開始的方法。';

  return {
    ...resultBase,
    analysisMode: 'deterministic_only',
    safetyAlert: { triggered: false, severity: 'none' },
    personalRecords,
    ruleTrace,
    matchedTheories: [...matchedTheories],
    focusDimensions: [...focusDimensions],
    activeDimensions,
    supportActions,
    empathyOpening,
  };
}
