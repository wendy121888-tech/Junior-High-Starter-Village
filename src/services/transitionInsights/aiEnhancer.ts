import type { TransitionFeedbackBundle } from '../../types/transitionInsights.ts';
import {
  readTransitionToneRequest, readTransitionToneResponse,
  transitionToneHost, transitionToneOrigin, transitionTonePath, transitionTonePort,
  type TransitionTone,
} from './toneContract.ts';

export function localTransitionToneEndpoint(dev: boolean, origin: string): string | undefined {
  return dev && origin === transitionToneOrigin
    ? 'http://' + transitionToneHost + ':' + transitionTonePort + transitionTonePath : undefined;
}

export function toneRequestFor(feedback: TransitionFeedbackBundle): TransitionTone | undefined {
  if (feedback.mode !== 'education') return;
  const { empathyOpening, reflectionPrompt } = feedback.forRadarDashboard;
  return readTransitionToneRequest({ empathyOpening, reflectionPrompt });
}

type ToneResult = { kind: 'mock'; tone: TransitionTone } | { kind: 'fallback' };

export async function enhanceTransitionTone(
  feedback: TransitionFeedbackBundle,
  options: { endpoint?: string; signal: AbortSignal; timeoutMs?: number; send?: typeof fetch },
): Promise<ToneResult> {
  const payload = toneRequestFor(feedback);
  if (!payload || !options.endpoint || options.signal.aborted) return { kind: 'fallback' };

  try {
    const timeout = AbortSignal.timeout(options.timeoutMs ?? 5000);
    const signal = AbortSignal.any([timeout, options.signal]);
    const result = await (options.send ?? fetch)(options.endpoint, {
      method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store', signal,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    if (!result.ok || signal.aborted || !result.headers.get('content-type')?.startsWith('application/json')) {
      return { kind: 'fallback' };
    }
    const mode = result.headers.get('x-transition-mode');
    if (mode !== 'mock') return { kind: 'fallback' };
    const tone = readTransitionToneResponse(await result.json(), payload);
    if (!tone || signal.aborted) return { kind: 'fallback' };
    return { kind: mode, tone };
  } catch {
    return { kind: 'fallback' };
  }
}
