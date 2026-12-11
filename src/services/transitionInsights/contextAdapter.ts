import type { ProgressLogEntry, MicroTask } from '../../types/village.ts';
import type {
  TransitionActionEvidence, TransitionFeedbackContext, TransitionInsightsInput,
} from '../../types/transitionInsights.ts';
import type { VisionSceneExample, VisionSceneResult } from '../aiService.ts';
import { assessTransitionSafety } from './safetyGuard.ts';

type ConfirmedSignal<T> = { readonly confirmation: 'student_confirmed' | 'pending_confirmation'; readonly value: T };
type ActionLog = Pick<ProgressLogEntry, 'dimension' | 'source'> & Partial<Pick<ProgressLogEntry, 'timestamp' | 'occurredOn'>>;

interface TransitionSourceContext {
  readonly studentText?: string;
  readonly speech?: ConfirmedSignal<string>;
  readonly vision?: ConfirmedSignal<Pick<VisionSceneResult, 'summary' | 'caution' | 'actions'> & {
    readonly sceneType: VisionSceneExample;
  }>;
  readonly records?: {
    /** Default/demo state and AI inferences must not be labeled real. */
    readonly provenance: 'verified_real' | 'unverified_or_demo';
    readonly logs?: readonly ActionLog[];
    readonly complete?: boolean;
    readonly tasks?: readonly Pick<MicroTask, 'dimension' | 'completed'>[];
    readonly checkedStarterItems?: readonly string[];
    readonly datedStarterItems?: readonly { readonly occurredOn: string }[];
  };
  readonly companionMode?: NonNullable<NonNullable<TransitionInsightsInput['crossSkillSignals']>['companionContext']>['mode'];
  readonly period?: TransitionFeedbackContext['period'];
  readonly parentSharing?: TransitionFeedbackContext['parentSharing'];
  readonly sharingScopeId?: TransitionFeedbackContext['sharingScopeId'];
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** One projection for the analysis call and its feedback context. No UI or storage reads. */
export function adaptTransitionContext(source: TransitionSourceContext): {
  analysisInput: TransitionInsightsInput;
  feedbackContext: TransitionFeedbackContext;
} {
  const text = source.studentText?.trim();
  const speech = source.speech?.confirmation === 'student_confirmed' ? source.speech.value.trim() : '';
  const vision = source.vision?.confirmation === 'student_confirmed' ? source.vision.value : undefined;
  // Treat recognition as a clue only. Pass a marker, not the possible crisis transcript.
  const recognizedVision = source.vision?.value;
  const recognizedText = [
    source.speech?.value,
    recognizedVision?.summary,
    recognizedVision?.caution,
    ...(Array.isArray(recognizedVision?.actions) ? recognizedVision.actions.slice(0, 10) : []),
  ].filter((value): value is string => typeof value === 'string')
    .map(value => value.slice(0, 4000).normalize('NFKC')).join('。');
  const recognitionSafetyCheck = recognizedText
    ? assessTransitionSafety(recognizedText, '') !== undefined : false;
  const records = source.records?.provenance === 'verified_real' ? source.records : undefined;
  // An AI log may exist for breath guidance or a model inference; provenance of the action is unknown here.
  const logs = records?.logs?.filter(log => log.source === 'custom' || log.source === 'task');
  const evidence: TransitionActionEvidence[] = [];
  for (const log of logs ?? []) {
    const date = log.occurredOn ?? log.timestamp;
    evidence.push({
      source: 'progress_log',
      dimension: log.dimension,
      ...(isCalendarDate(date) ? { occurredOn: date } : {}),
    });
  }
  if (records?.tasks?.some(task => task.completed)) {
    // Prefer a progress log for the same task dimension to avoid duplicate descriptions.
    for (const task of records.tasks) {
      if (task.completed && !evidence.some(entry => entry.dimension === task.dimension)) {
        evidence.push({ source: 'micro_task', dimension: task.dimension });
      }
    }
  }
  if (records?.checkedStarterItems?.some(id => id.trim())) {
    evidence.push({ source: 'starter_checklist' });
  }
  for (const item of records?.datedStarterItems ?? []) {
    if (isCalendarDate(item.occurredOn)) evidence.push({ source: 'starter_checklist', occurredOn: item.occurredOn });
  }
  // Confirm emptiness only for a complete collection. An AI-only batch is ambiguous.
  const recordsComplete = !!records && (records.complete ?? (records.logs !== undefined && records.tasks !== undefined)) &&
    logs?.length === records.logs?.length;

  return {
    analysisInput: {
      studentContext: {
        ...(text || speech ? { latestStudentInput: text || speech, inputSource: text ? 'text' : 'speech_transcript' } : {}),
        ...(logs?.length || (recordsComplete && !evidence.length) ? { logs: (logs ?? []).map(({ dimension, source }) => ({ dimension, source })) } : {}),
        ...(records?.tasks ? { tasks: records.tasks.map(({ dimension, completed }) => ({ dimension, completed })) } : {}),
      },
      crossSkillSignals: {
        ...(vision ? { visionScene: {
          sceneType: vision.sceneType, summary: vision.summary, caution: vision.caution, actions: [...vision.actions],
        } } : {}),
        ...(source.companionMode || recognitionSafetyCheck ? { companionContext: {
          ...(source.companionMode ? { mode: source.companionMode } : {}),
          ...(recognitionSafetyCheck ? { recognitionSafetyCheck: true } : {}),
        } } : {}),
      },
    },
    feedbackContext: {
      signals: {
        text: text ? 'student_statement' : 'missing',
        speech: source.speech?.confirmation ?? 'missing',
        vision: source.vision?.confirmation ?? 'missing',
      },
      ...(evidence.length || recordsComplete ? { recordEvidence: evidence } : {}),
      ...(source.period ? { period: { startDate: source.period.startDate, endDate: source.period.endDate } } : {}),
      ...(source.sharingScopeId ? { sharingScopeId: source.sharingScopeId } : {}),
      ...(source.parentSharing ? { parentSharing: source.parentSharing.status === 'granted'
        ? { status: 'granted', approvedFocus: source.parentSharing.approvedFocus, scopeId: source.parentSharing.scopeId } : { status: 'withheld' } } : {}),
    },
  };
}
