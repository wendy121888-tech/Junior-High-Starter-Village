import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Check, ChevronDown, Compass, HeartHandshake, RotateCcw } from 'lucide-react';
import { enhanceTransitionTone, localTransitionToneEndpoint, toneRequestFor } from '../services/transitionInsights/aiEnhancer';
import type { TransitionTone } from '../services/transitionInsights/toneContract';
import { adaptTransitionContext } from '../services/transitionInsights/contextAdapter';
import { buildTransitionFeedback } from '../services/transitionInsights/feedbackAdapter';
import { analyzeTransition } from '../services/transitionInsights';
import type { TransitionFeedbackBundle, TransitionTheoryId } from '../types/transitionInsights';

const MAX_INPUT_LENGTH = 500;

const examples = [
  { label: '作業和休息', text: '最近作業寫到半夜，早上睡不飽，我不知道怎麼安排時間。' },
  { label: '讀書卡住', text: '生物上課聽不懂，我是不是變笨了？' },
  { label: '和同學開口', text: '國小朋友都不同班，我不敢跟別人說話。' },
];

const theoryDetails: Record<TransitionTheoryId, { name: string; application: string }> = {
  school_transition_stage_env_fit: { name: '階段與環境適配', application: '從新環境的要求與目前的需要找出可以調整的地方。' },
  growth_mindset: { name: '成長型思維', application: '遇到卡關時，先試著調整一種做法。' },
  self_efficacy: { name: '自我效能', application: '從可做到的小步驟開始，有紀錄時再回顧實際行動。' },
  self_regulated_learning: { name: '自我調整學習', application: '把時間、策略與休息一起納入計畫。' },
  scaffolding: { name: '鷹架教學', application: '先把複雜的事情拆成一個可以起步的步驟。' },
  social_emotional_learning: { name: '社會情緒學習', application: '先理解感受，再一起想合適的求助或支持方式。' },
};

const focusStyle = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]';
const secondaryButton = 'min-h-11 cursor-pointer rounded-xl border border-[var(--border-soft)] bg-white px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-[var(--bg-page)] ' + focusStyle;

export function TransitionInsightsCard() {
  const id = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<TransitionFeedbackBundle | null>(null);
  const [error, setError] = useState('');
  const [selectedStep, setSelectedStep] = useState<number | null>(null);
  const toneRequest = useRef<AbortController | null>(null);
  const [toneState, setToneState] = useState<
    { kind: 'idle' | 'pending' | 'fallback' } | { kind: 'mock'; tone: TransitionTone }
  >({ kind: 'idle' });
  const toneEndpoint = typeof window === 'undefined' ? undefined
    : localTransitionToneEndpoint(import.meta.env.DEV, window.location.origin);
  const tone = 'tone' in toneState ? toneState.tone : undefined;

  useEffect(() => () => {
    toneRequest.current?.abort();
    toneRequest.current = null;
  }, []);

  useEffect(() => {
    if (result) resultHeading.current?.focus();
  }, [result]);

  function resetTone() {
    toneRequest.current?.abort();
    toneRequest.current = null;
    setToneState({ kind: 'idle' });
  }

  async function requestTone() {
    if (!result || !toneEndpoint || toneRequest.current || !toneRequestFor(result)) return;
    const controller = new AbortController();
    toneRequest.current = controller;
    setToneState({ kind: 'pending' });
    const next = await enhanceTransitionTone(result, { endpoint: toneEndpoint, signal: controller.signal });
    if (toneRequest.current !== controller || controller.signal.aborted) return;
    toneRequest.current = null;
    setToneState(next);
  }

  function replaceInput(next: string) {
    resetTone();
    setInput(next);
    setResult(null);
    setError('');
    setSelectedStep(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetTone();
    const studentText = input.trim();
    setResult(null);
    setSelectedStep(null);
    if (!studentText || input.length > MAX_INPUT_LENGTH) {
      setError(!studentText ? '可以先寫一句你今天遇到的事。' : '請把文字縮短到 500 字以內再試一次。');
      inputRef.current?.focus();
      return;
    }
    setError('');
    try {
      const { analysisInput, feedbackContext } = adaptTransitionContext({ studentText });
      setResult(buildTransitionFeedback(analyzeTransition(analysisInput), feedbackContext));
    } catch {
      setError('這次沒有產生建議。你可以稍後再試，也可以找一位信任的大人聊聊。');
    }
  }

  return (
    <section aria-labelledby={id + '-title'} className="min-w-0 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] font-sans shadow-xs">
      <header className="flex items-start gap-3 rounded-t-3xl border-b border-[var(--border-warm)] bg-morning-wash p-4 sm:p-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-primary)] text-white">
          <Compass aria-hidden="true" className="size-6" />
        </span>
        <div className="min-w-0">
          <h3 id={id + '-title'} className="text-lg font-extrabold tracking-tight text-[var(--text-main)]">我的適應導航</h3>
          <p lang="en" className="text-xs font-semibold text-[var(--text-muted)]">My Adaptation Navigator</p>
        </div>
      </header>
      <div className="space-y-4 p-4 sm:p-5">
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label htmlFor={id + '-input'} className="block text-sm font-extrabold text-[var(--text-main)]">
              今天的你，遇到了什麼挑戰呢？
            </label>
            <p id={id + '-help'} className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
              不需要一次解決所有問題，我們可以先找到適合你的一小步。
            </p>
          </div>
          <div>
            <textarea
              ref={inputRef}
              id={id + '-input'}
              value={input}
              onChange={event => replaceInput(event.currentTarget.value)}
              maxLength={MAX_INPUT_LENGTH}
              rows={4}
              aria-invalid={Boolean(error && (!input.trim() || input.length > MAX_INPUT_LENGTH))}
              aria-describedby={[id + '-help', id + '-count', error ? id + '-error' : ''].filter(Boolean).join(' ')}
              className={'block w-full resize-y rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-card)] px-3 py-3 text-base leading-relaxed text-[var(--text-main)] ' + focusStyle}
            />
            <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-[var(--text-muted)]">
              <span>不用填姓名、學號或聯絡方式。</span>
              <span id={id + '-count'}>{input.length}/{MAX_INPUT_LENGTH} 字</span>
            </div>
          </div>
          <div role="group" aria-label="填入虛構範例" className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">虛構範例</span>
            {examples.map(({ label, text }) => (
              <button key={label} type="button" className={secondaryButton} onClick={() => {
                replaceInput(text);
                inputRef.current?.focus();
              }}>{label}</button>
            ))}
          </div>
          {error && <p id={id + '-error'} role="alert" className="rounded-xl bg-[var(--bg-warm-soft)] px-3 py-2 text-sm font-semibold text-stone-800">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={'min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-white hover:bg-[var(--color-primary-hover)] ' + focusStyle}>找到我的下一步</button>
            <button type="button" className={secondaryButton + ' inline-flex items-center gap-1.5'} onClick={() => {
              replaceInput('');
              inputRef.current?.focus();
            }}><RotateCcw aria-hidden="true" className="size-4" />重新開始</button>
          </div>
        </form>

        <p role="status" className="sr-only">
          {result?.mode === 'safety' ? '已顯示安全求助指引。' : result ? '已顯示你的適應建議。' : ''}
        </p>
        {result?.mode === 'safety' && (
          <section aria-labelledby={id + '-result'} className="space-y-3 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-4 text-sm leading-relaxed break-words text-stone-800">
            <h4 ref={resultHeading} tabIndex={-1} id={id + '-result'} className={'flex scroll-mt-32 items-center gap-2 text-base font-extrabold ' + focusStyle}>
              <HeartHandshake aria-hidden="true" className="size-5 shrink-0" />安全求助：先找一位大人陪你
            </h4>
            <p>{result.safetyAlert.guidance}</p>
            <p>可以找可信任的家長、導師或學校輔導人員。如果有立即危險，請找附近的大人，請他們協助聯絡當地緊急救援。</p>
            <div className="rounded-xl bg-white px-3 py-2">
              <p className="font-bold">不知道怎麼開口時，可以說</p>
              <p className="mt-1">{result.forCompanion.adultHelpOpening}</p>
            </div>
          </section>
        )}
        {result?.mode === 'education' && (
          <section aria-labelledby={id + '-result'} className="space-y-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page)] p-4 text-sm leading-relaxed break-words">
            <h4 ref={resultHeading} tabIndex={-1} id={id + '-result'} className={'scroll-mt-32 text-base font-extrabold ' + focusStyle}>
              今日適應焦點 · {result.forRadarDashboard.adaptationFocus}
            </h4>
            <p>{tone?.empathyOpening ?? result.forRadarDashboard.empathyOpening}</p>
            {toneEndpoint && toneRequestFor(result) && (
              <div className="space-y-2 rounded-xl border border-[var(--border-soft)] bg-white p-3">
                <p className="text-xs text-[var(--text-muted)]">本機模擬只使用通用回饋文字。你的輸入會留在目前頁面。</p>
                <div className="flex flex-wrap gap-2">
                  {toneState.kind === 'idle' || toneState.kind === 'fallback' ? (
                    <button type="button" className={secondaryButton} onClick={() => { void requestTone(); }}>模擬調整回饋語氣</button>
                  ) : (
                    <button type="button" className={secondaryButton} onClick={resetTone}>
                      {toneState.kind === 'pending' ? '取消語氣調整' : '切回本地回饋'}
                    </button>
                  )}
                </div>
                <p role="status" className="text-xs font-semibold text-[var(--text-muted)]">
                  {toneState.kind === 'pending' ? '正在本機模擬，原本的建議仍可使用。'
                    : toneState.kind === 'mock' ? '語氣增強完成（本機模擬）。'
                    : toneState.kind === 'fallback' ? '模擬暫時無法使用，已保留原本建議。' : '本地分析'}
                </p>
              </div>
            )}
            <div>
              <h5 className="font-bold">今天可以試試的一小步</h5>
              <ul className="mt-2 space-y-2">
                {result.forRadarDashboard.microTasks.map((step, index) => (
                  <li key={index} className="rounded-xl border border-[var(--border-soft)] bg-white p-3">
                    <p id={id + '-step-' + index}>{step.text}</p>
                    <button
                      type="button"
                      aria-pressed={selectedStep === index}
                      aria-describedby={id + '-step-' + index}
                      className={secondaryButton + ' mt-2 inline-flex items-center gap-1.5 aria-pressed:border-[var(--color-primary)] aria-pressed:text-[var(--color-primary)]'}
                      onClick={() => setSelectedStep(selectedStep === index ? null : index)}
                    >{selectedStep === index && <Check aria-hidden="true" className="size-4" />}我願意試試看</button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[var(--text-muted)]">{result.forRadarDashboard.actionRationale}</p>
              <p role="status" className="text-[var(--color-primary)]">{selectedStep !== null ? '已選為這次想試的一步。你也可以改選或晚點再做。' : ''}</p>
            </div>
            <div>
              <h5 className="font-bold">想一想</h5>
              <p>{tone?.reflectionPrompt ?? result.forRadarDashboard.reflectionPrompt}</p>
            </div>
            <p className="text-xs text-[var(--text-muted)]">{result.forRadarDashboard.nonDiagnosticReminder}</p>
            {!!result.trace.ruleTrace.length && (
              <details className="group border-t border-[var(--border-soft)] pt-2 text-xs text-[var(--text-muted)]">
                <summary className={'flex min-h-11 cursor-pointer items-center gap-1.5 font-bold ' + focusStyle}><ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />教育設計依據</summary>
                <p>規則版本 {result.trace.rulesVersion}。這些理論提供建議方向，學習成效需由後續實際行動觀察。</p>
                <ul className="mt-2 space-y-1">
                  {result.trace.matchedTheories.map(theory => <li key={theory}><strong>{theoryDetails[theory].name}</strong> · {theoryDetails[theory].application}</li>)}
                  {result.trace.ruleTrace.map(({ ruleId }) => <li key={ruleId}><code className="break-all">{ruleId}</code></li>)}
                </ul>
              </details>
            )}
          </section>
        )}
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          分析在這個頁面本機完成，你寫下的內容不會上傳或儲存。建議供你參考，無法取代心理評估或可信任成人的協助。
        </p>
      </div>
    </section>
  );
}
