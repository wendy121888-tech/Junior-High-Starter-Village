import type {
  ParentSupportFeedback, StudentWeeklyFeedback, TransitionActionEvidence,
  TransitionFeedbackBundle, TransitionFeedbackContext, TransitionInsightsOutput,
  TransitionSupportAction,
} from '../../types/transitionInsights.ts';
import type { RadarDimensionKey } from '../../types/village.ts';
import { isCalendarDate } from './contextAdapter.ts';

const topics: Record<RadarDimensionKey, { title: string; prompt: string; home: string; encouragement: string }> = {
  time: {
    title: '安排時間和休息',
    prompt: '哪一件事最需要先做？你想留多少時間休息？',
    home: '一起選出今天最急的一件事，並先約好收工時間。',
    encouragement: '我們先挑一件最急的事，做一小段就可以休息。',
  },
  comprehension: {
    title: '找出讀書卡住的地方',
    prompt: '如果只挑一題或一小段，你會想從哪裡開始？',
    home: '請孩子選一題或一小段，陪他指出哪裡開始看不懂。',
    encouragement: '我們先找出第一個卡住的地方，你可以決定要不要一起看。',
  },
  homework: {
    title: '把作業拆成小步',
    prompt: '哪一項作業可以先做一小部分，剩下的等一下再安排？',
    home: '一起核對繳交時間，讓孩子選一個短步驟先做。',
    encouragement: '你可以先挑一個小步驟，其他的等做完再一起看。',
  },
  resilience: {
    title: '遇到挫折時留一點緩衝',
    prompt: '如果可以先停一下，你想休息、聊聊，還是試一個小步驟？',
    home: '先留時間聽孩子說，再問他想休息一下還是一起想辦法。',
    encouragement: '你可以先說說哪裡最難受，我會聽。',
  },
  social: {
    title: '試一種自在的求助方式',
    prompt: '如果想開口，有哪個人或哪一句話會讓你比較自在？',
    home: '陪孩子想一位願意請教的老師或同學，由孩子決定何時開口。',
    encouragement: '你可以想好一句最自在的開場，我願意陪你練習。',
  },
};

const generalAdultHelp = '我想找你聊一下，有件事我希望有人陪我處理，可以聽我說嗎？';

function evidenceLabel(record: TransitionActionEvidence): string {
  if (record.source === 'starter_checklist') return '新生準備清單有勾選紀錄。';
  const topic = record.dimension ? topics[record.dimension]?.title : undefined;
  if (record.source === 'micro_task') return topic ? topic + '的任務有完成紀錄。' : '有微任務完成紀錄。';
  return topic ? '有一則關於「' + topic + '」的行動紀錄。' : '有一則已確認的行動紀錄。';
}

type WeeklySummary<T = StudentWeeklyFeedback> = T extends StudentWeeklyFeedback
  ? Pick<T, 'recordStatus' | 'actionEvidence' | 'effortSummary' | 'period'>
  : never;

function weeklyEvidence(context: TransitionFeedbackContext): WeeklySummary {
  const { recordEvidence, period } = context;
  if (!recordEvidence) return {
    recordStatus: 'not_provided', actionEvidence: [], effortSummary: '目前沒有收到可供回顧的行動紀錄。',
  };
  if (!recordEvidence.length) return {
    recordStatus: 'empty', actionEvidence: [], effortSummary: '這份已確認的紀錄目前是空的，你可以選擇從一件小事開始記。',
  };
  if (period && isCalendarDate(period.startDate) && isCalendarDate(period.endDate) && period.startDate <= period.endDate) {
    const inPeriod = recordEvidence.filter(record => isCalendarDate(record.occurredOn) &&
      record.occurredOn >= period.startDate && record.occurredOn <= period.endDate);
    const [first, ...others] = [...new Set(inPeriod.map(evidenceLabel))];
    if (first) return {
      recordStatus: 'in_period', period: { startDate: period.startDate, endDate: period.endDate }, actionEvidence: [first, ...others],
      effortSummary: '這段期間有已確認的行動紀錄，可以從其中一件回想當時怎麼開始。',
    };
  }
  const first = evidenceLabel(recordEvidence[0]);
  const others = [...new Set(recordEvidence.slice(1).map(evidenceLabel))].filter(label => label !== first);
  return {
    recordStatus: 'unscoped', actionEvidence: [first, ...others],
    effortSummary: '有已確認的行動可以回顧，目前沒有可歸在指定期間內的紀錄。',
  };
}

/** Reviewed wording for a learner-only preview; sharing eligibility is evaluated separately. */
export function parentSupportPreview(focus: RadarDimensionKey) {
  const topic = topics[focus];
  return { supportFocus: topic.title, homeStrategy: topic.home, encouragement: topic.encouragement };
}

function parentSupport(context: TransitionFeedbackContext, focus: readonly RadarDimensionKey[]): ParentSupportFeedback {
  const grant = context.parentSharing;
  if (grant?.status !== 'granted' || !context.sharingScopeId?.trim() ||
      grant.scopeId !== context.sharingScopeId || !focus.includes(grant.approvedFocus)) return {
    status: 'withheld',
    generalSupport: '家長可以先問孩子想被聽聽，還是想一起想辦法，並讓孩子自己決定什麼時候聊。',
  };
  const { approvedFocus } = grant;
  return {
    status: 'granted',
    shareableSummary: {
      approvedFocus, ...parentSupportPreview(approvedFocus),
      reminder: '關心孩子自己的步調，避免比較、責備或一次要求太多。',
      ...(approvedFocus === 'social' ? { schoolCollaboration: '若孩子願意，可以一起請導師協助安排容易開口的時機。' } : {}),
    },
  };
}

/** analysis is the trusted result of analyzeTransition, not a user-supplied text payload. */
export function buildTransitionFeedback(
  analysis: TransitionInsightsOutput,
  context: TransitionFeedbackContext = {},
): TransitionFeedbackBundle {
  const trace = {
    rulesVersion: analysis.rulesVersion,
    ruleTrace: analysis.ruleTrace.map(({ ruleId, outcome, reasonCodes }) => ({ ruleId, outcome, reasonCodes: [...reasonCodes] })),
    matchedTheories: [...analysis.matchedTheories],
    researchStatisticsUsed: false as const,
  };
  if (analysis.analysisMode === 'safety_escalation') {
    const { triggered, severity, category, guidance, referralChannels } = analysis.safetyAlert;
    return {
      mode: 'safety', trace,
      safetyAlert: { triggered, severity, category, guidance, referralChannels: [...referralChannels] },
      forCompanion: { recommendedMode: analysis.recommendedMode, adultHelpOpening: '我現在需要有人陪我確認安全，可以現在幫我嗎？' },
    };
  }

  const focusDimensions = [...analysis.focusDimensions];
  const focus = focusDimensions[0];
  const topic = focus ? topics[focus] : undefined;
  const adaptationFocus = topic?.title ?? '找一件可以慢慢開始的事';
  const reflectionPrompt = topic?.prompt ?? '如果只做一小步，哪一件事會讓你比較好開始？';
  const confirmationPending = context.signals?.vision === 'pending_confirmation' || context.signals?.speech === 'pending_confirmation';
  const actions = analysis.supportActions;
  const choice = (selected: readonly TransitionSupportAction[]) => selected.slice(0, 2).map(({ kind, text, dimension }) => ({
    kind, text, ...(dimension ? { dimension } : {}), optional: true as const,
  }));
  const actionable = actions.filter(action => action.kind !== 'reflection');
  const microTasks = choice(actionable.length ? actionable : actions);
  const nextStep = microTasks[0]?.text ?? '若你願意，先想一件可以從小處開始的事。';
  const weekly = weeklyEvidence(context);
  return {
    mode: 'education', trace,
    forRadarDashboard: {
      adaptationFocus, focusDimensions, empathyOpening: analysis.empathyOpening, microTasks,
      actionRationale: focus === 'time' ? '把事情拆小，才比較有空間留給休息。'
        : '先試一個容易開始的做法，比同時處理好幾件事負擔小。',
      reflectionPrompt,
      nonDiagnosticReminder: '雷達分數是活動指標；你可以略過、晚點做，或換一個方法。',
    },
    forCompanion: {
      empathyOpening: analysis.empathyOpening,
      possibleDifficulty: topic ? '「' + adaptationFocus + '」可能值得先聊聊。' : '目前還需要多一點線索才能知道哪裡卡住。',
      openQuestion: confirmationPending ? '有一段辨識資訊還待確認，你想先用自己的話說最需要幫忙的地方嗎？'
        : reflectionPrompt,
      supportStrategies: choice(actions),
      ...(focus === 'social' || focus === 'resilience' ? { adultHelpOpening: generalAdultHelp } : {}),
    },
    forWeeklyReport: {
      studentFeedback: {
        ...weekly, adaptationFocus, nextStep, reflectionPrompt,
        encouragement: '可以照自己的步調試一小步，再看看這個方法合不合適。',
      },
      parentSupport: parentSupport(context, focusDimensions),
    },
  };
}
