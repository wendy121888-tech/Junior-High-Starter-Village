import type { CompanionMode, MicroTask, ProgressLogEntry, RadarDimensionKey, RadarScores } from './village';
import type { transitionRuleset } from '../services/transitionInsights/ruleset';

export type TransitionTheoryId = (typeof transitionRuleset.theories)[number];
export type TransitionRuleId = keyof typeof transitionRuleset.ruleOwners;
export type TransitionResearchDataStatus = 'missing';

export interface TransitionInsightsInput {
  readonly studentContext?: {
    readonly radarScores?: Readonly<RadarScores>;
    readonly baselineScores?: Readonly<RadarScores>;
    readonly tasks?: readonly Readonly<Pick<MicroTask, 'dimension' | 'completed'>>[];
    readonly logs?: readonly Readonly<Pick<ProgressLogEntry, 'dimension' | 'source'>>[];
    readonly latestStudentInput?: string | null;
    readonly inputSource?: 'text' | 'speech_transcript';
  };
  readonly crossSkillSignals?: {
    readonly visionScene?: {
      readonly sceneType: 'schedule' | 'exam' | 'contact';
      readonly summary?: string;
      readonly caution?: string;
      readonly actions?: readonly string[];
    } | null;
    readonly companionContext?: {
      readonly mode?: CompanionMode;
      readonly completedBreathing?: boolean;
      readonly recentEmotionalTheme?: string | null;
      readonly safetyConcern?: 'reported' | 'immediate';
      readonly recognitionSafetyCheck?: true;
    } | null;
  };
}

export interface TransitionRuleTrace {
  readonly ruleId: TransitionRuleId;
  readonly outcome: 'triggered';
  readonly reasonCodes: readonly string[];
}

export type TransitionSafetyStatus =
  | { readonly triggered: false; readonly severity: 'none' }
  | {
    readonly triggered: true;
    readonly severity: 'check_in' | 'urgent_referral' | 'immediate_danger';
    readonly category: 'school_safety' | 'self_harm_concern' | 'other_safety_concern';
    readonly guidance: string;
    readonly referralChannels: readonly ('trusted_adult' | 'school_support' | 'emergency_help')[];
  };

export interface TransitionSupportAction {
  readonly kind: 'micro_step' | 'reflection' | 'help_seeking';
  readonly text: string;
  readonly dimension?: RadarDimensionKey;
  readonly optional: true;
}

interface TransitionResultBase {
  readonly rulesVersion: string;
  readonly researchDataStatus: TransitionResearchDataStatus;
  readonly researchStatisticsUsed: false;
  readonly ruleTrace: readonly TransitionRuleTrace[];
}

export type TransitionInsightsOutput = TransitionResultBase & (
  | {
    readonly analysisMode: 'safety_escalation';
    readonly safetyAlert: Extract<TransitionSafetyStatus, { triggered: true }>;
    readonly matchedTheories: readonly [];
    readonly supportActions: readonly [];
    readonly recommendedMode: 'adult_referral';
  }
  | {
    readonly analysisMode: 'deterministic_only';
    readonly safetyAlert: Extract<TransitionSafetyStatus, { triggered: false }>;
    readonly personalRecords: 'not_provided' | 'empty' | 'available';
    readonly matchedTheories: readonly TransitionTheoryId[];
    readonly focusDimensions: readonly RadarDimensionKey[];
    readonly activeDimensions: readonly RadarDimensionKey[];
    readonly supportActions: readonly TransitionSupportAction[];
    readonly empathyOpening: string;
  }
);

export type TransitionEvidenceSource = 'progress_log' | 'micro_task' | 'starter_checklist';

export interface TransitionActionEvidence {
  readonly source: TransitionEvidenceSource;
  readonly dimension?: RadarDimensionKey;
  /** Explicit local calendar date from the record, never inferred from a display time. */
  readonly occurredOn?: string;
}

export interface TransitionFeedbackContext {
  readonly signals?: {
    readonly text: 'student_statement' | 'missing';
    readonly speech: 'student_confirmed' | 'pending_confirmation' | 'missing';
    readonly vision: 'student_confirmed' | 'pending_confirmation' | 'missing';
  };
  /** Undefined means no authoritative collection was supplied. */
  readonly recordEvidence?: readonly TransitionActionEvidence[];
  readonly period?: { readonly startDate: string; readonly endDate: string };
  /** Opaque identifier for the current student context and analysis scope. Never emitted. */
  readonly sharingScopeId?: string;
  readonly parentSharing?: { readonly status: 'granted'; readonly approvedFocus: RadarDimensionKey; readonly scopeId: string } |
    { readonly status: 'withheld' };
}

export interface DashboardFeedback {
  readonly adaptationFocus: string;
  readonly focusDimensions: readonly RadarDimensionKey[];
  readonly empathyOpening: string;
  readonly microTasks: readonly TransitionSupportAction[];
  readonly actionRationale: string;
  readonly reflectionPrompt: string;
  readonly nonDiagnosticReminder: string;
}

export interface CompanionFeedback {
  readonly empathyOpening: string;
  readonly possibleDifficulty: string;
  readonly openQuestion: string;
  readonly supportStrategies: readonly TransitionSupportAction[];
  readonly adultHelpOpening?: string;
}

type WeeklyEvidence =
  | { readonly recordStatus: 'in_period'; readonly period: NonNullable<TransitionFeedbackContext['period']>;
      readonly actionEvidence: readonly [string, ...string[]] }
  | { readonly recordStatus: 'unscoped'; readonly actionEvidence: readonly [string, ...string[]]; readonly period?: never }
  | { readonly recordStatus: 'empty' | 'not_provided'; readonly actionEvidence: readonly []; readonly period?: never };

export type StudentWeeklyFeedback = WeeklyEvidence & {
  readonly adaptationFocus: string;
  readonly effortSummary: string;
  readonly nextStep: string;
  readonly reflectionPrompt: string;
  readonly encouragement: string;
};

export type ParentSupportFeedback =
  | { readonly status: 'withheld'; readonly generalSupport: string; readonly shareableSummary?: never }
  | {
    readonly status: 'granted';
    readonly shareableSummary: {
      readonly approvedFocus: RadarDimensionKey;
      readonly supportFocus: string;
      readonly homeStrategy: string;
      readonly encouragement: string;
      readonly reminder: string;
      readonly schoolCollaboration?: string;
    };
    readonly generalSupport?: never;
  };

type FeedbackTrace = Pick<TransitionInsightsOutput,
  'rulesVersion' | 'ruleTrace' | 'matchedTheories' | 'researchStatisticsUsed'>;

export type TransitionFeedbackBundle =
  | {
    readonly mode: 'education';
    readonly trace: FeedbackTrace;
    readonly forRadarDashboard: DashboardFeedback;
    readonly forCompanion: CompanionFeedback;
    readonly forWeeklyReport: {
      readonly studentFeedback: StudentWeeklyFeedback;
      readonly parentSupport: ParentSupportFeedback;
    };
    readonly safetyAlert?: never;
  }
  | {
    readonly mode: 'safety';
    readonly trace: FeedbackTrace;
    readonly safetyAlert: Extract<TransitionSafetyStatus, { triggered: true }>;
    readonly forCompanion: { readonly recommendedMode: 'adult_referral'; readonly adultHelpOpening: string };
    readonly forRadarDashboard?: never;
    readonly forWeeklyReport?: never;
  };
