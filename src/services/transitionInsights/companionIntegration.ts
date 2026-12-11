import type { CompanionMode } from '../../types/village.ts';
import type { CompanionFeedback, TransitionFeedbackBundle } from '../../types/transitionInsights.ts';
import { adaptTransitionContext } from './contextAdapter.ts';
import { buildTransitionFeedback } from './feedbackAdapter.ts';
import { analyzeTransition } from './index.ts';

export function analyzeCompanionTurn(text: string, mode: CompanionMode, source: 'text' | 'confirmed_voice'): TransitionFeedbackBundle {
  const { analysisInput, feedbackContext } = adaptTransitionContext({
    companionMode: mode,
    ...(source === 'text' ? { studentText: text } : { speech: { confirmation: 'student_confirmed', value: text } }),
  });
  return buildTransitionFeedback(analyzeTransition(analysisInput), feedbackContext);
}

export function checkCompanionVoiceDraft(text: string): Extract<TransitionFeedbackBundle, { mode: 'safety' }> | undefined {
  const { analysisInput, feedbackContext } = adaptTransitionContext({
    speech: { confirmation: 'pending_confirmation', value: text },
  });
  if (!analysisInput.crossSkillSignals?.companionContext?.recognitionSafetyCheck) return;
  const result = buildTransitionFeedback(analyzeTransition(analysisInput), feedbackContext);
  if (result.mode === 'safety') return result;
}

export function formatCompanionFeedback(feedback: CompanionFeedback): string {
  return [
    feedback.empathyOpening, feedback.possibleDifficulty, feedback.openQuestion,
    ...feedback.supportStrategies.slice(0, 2).map(strategy => strategy.text),
    feedback.adultHelpOpening,
  ].filter(Boolean).join('\n\n');
}

type VisionSummary = NonNullable<NonNullable<Parameters<typeof adaptTransitionContext>[0]['vision']>['value']>;

export function analyzeCompanionVision(
  vision: VisionSummary, mode: CompanionMode, confirmation: 'pending_confirmation' | 'student_confirmed',
): TransitionFeedbackBundle | undefined {
  const { analysisInput, feedbackContext } = adaptTransitionContext({
    companionMode: mode,
    vision: { confirmation, value: {
      sceneType: vision.sceneType, summary: vision.summary, caution: vision.caution, actions: vision.actions,
    } },
  });
  if (confirmation === 'pending_confirmation' &&
      !analysisInput.crossSkillSignals?.companionContext?.recognitionSafetyCheck) return;
  return buildTransitionFeedback(analyzeTransition(analysisInput), feedbackContext);
}
