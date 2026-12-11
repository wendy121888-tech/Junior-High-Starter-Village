import type { RadarDimensionKey } from '../../types/village.ts';
import type { TransitionFeedbackContext, TransitionInsightsOutput } from '../../types/transitionInsights.ts';
import { adaptTransitionContext, isCalendarDate } from './contextAdapter.ts';
import { buildTransitionFeedback, parentSupportPreview } from './feedbackAdapter.ts';
import { analyzeTransition } from './index.ts';

type Period = NonNullable<TransitionFeedbackContext['period']>;
type Records = NonNullable<Parameters<typeof adaptTransitionContext>[0]['records']>;
export type WeeklyShareGrant = Extract<TransitionFeedbackContext['parentSharing'], { status: 'granted' }>;

export function isWeeklyPeriod(period: Period): boolean {
  return isCalendarDate(period.startDate) && isCalendarDate(period.endDate) && period.startDate <= period.endDate;
}

export function generateTransitionWeeklyReport({ reflection, period, scopeId, records }: {
  reflection?: string;
  period?: Period;
  scopeId: string;
  records?: Records;
}) {
  if (period && !isWeeklyPeriod(period)) throw new RangeError('Invalid reporting period');
  // This entry accepts only the learner's current reflection and separately verified record inputs.
  const { analysisInput, feedbackContext } = adaptTransitionContext({
    studentText: reflection, period, records, sharingScopeId: scopeId,
  });
  const analysis = analyzeTransition(analysisInput);
  return {
    analysis, context: feedbackContext,
    feedback: buildTransitionFeedback(analysis, feedbackContext),
  };
}

export type WeeklyReportSnapshot = ReturnType<typeof generateTransitionWeeklyReport>;

export function weeklyShareGrant(snapshot: WeeklyReportSnapshot, topic: RadarDimensionKey): WeeklyShareGrant | undefined {
  if (snapshot.analysis.analysisMode !== 'deterministic_only' ||
      !snapshot.analysis.focusDimensions.includes(topic) || !snapshot.context.sharingScopeId?.trim()) return;
  return { status: 'granted', approvedFocus: topic, scopeId: snapshot.context.sharingScopeId };
}

function approvedSummary(analysis: TransitionInsightsOutput, context: TransitionFeedbackContext, grant: WeeklyShareGrant) {
  const feedback = buildTransitionFeedback(analysis, { ...context, parentSharing: grant });
  if (feedback.mode !== 'education') return;
  const parent = feedback.forWeeklyReport.parentSupport;
  if (parent.status === 'granted') {
    const { supportFocus, homeStrategy, encouragement } = parent.shareableSummary;
    return { supportFocus, homeStrategy, encouragement };
  }
}

// Preview is private to this screen. It neither records authorization nor makes data copyable.
export function previewWeeklyShare(snapshot: WeeklyReportSnapshot, topic: RadarDimensionKey) {
  if (snapshot.analysis.analysisMode === 'deterministic_only' && snapshot.analysis.focusDimensions.includes(topic)) {
    return parentSupportPreview(topic);
  }
}

export function authorizedWeeklyShareText(
  snapshot: WeeklyReportSnapshot,
  topic: RadarDimensionKey,
  grant: WeeklyShareGrant | undefined,
): string | undefined {
  if (!grant || grant.approvedFocus !== topic) return;
  const summary = approvedSummary(snapshot.analysis, snapshot.context, grant);
  if (summary) return [summary.supportFocus, summary.homeStrategy, summary.encouragement].join('\n');
}
