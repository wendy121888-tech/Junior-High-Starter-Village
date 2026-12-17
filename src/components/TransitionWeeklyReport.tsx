import { createContext, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Copy, HeartHandshake, Mail } from 'lucide-react';
import type { RadarDimensionKey } from '../types/village';
import {
  authorizedWeeklyShareText, generateTransitionWeeklyReport, isWeeklyPeriod, previewWeeklyShare,
  weeklyShareGrant, type WeeklyShareGrant,
} from '../services/transitionInsights/weeklyReportIntegration';

const focusNames: Record<RadarDimensionKey, string> = {
  time: '安排時間和休息',
  comprehension: '找出讀書卡住的地方',
  homework: '把作業拆成小步',
  resilience: '遇到挫折時留一點緩衝',
  social: '試一種自在的求助方式',
};
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]';
const control = 'rounded-xl border border-[var(--border-soft)] bg-white px-3 py-2 ' + focusRing;
const primary = 'min-h-11 rounded-xl bg-[var(--color-primary)] px-4 py-2 font-bold text-white hover:bg-[var(--color-primary-hover)] ' + focusRing;

export const PrivateSuggestion = createContext<React.ReactNode>(null)

export function TransitionWeeklyReport({ actionRecords }: { actionRecords?: Parameters<typeof generateTransitionWeeklyReport>[0]['records'] & { period?: {startDate:string; endDate:string} } }) {
  const fixed = actionRecords?.period;
  const id = useId();
  const revision = useRef(0);
  const activeCopy = useRef<number | null>(null);
  const mounted = useRef(false);
  const reportHeading = useRef<HTMLHeadingElement>(null);
  const topicSelect = useRef<HTMLSelectElement>(null);
  const [reflection, setReflection] = useState('');
  const [startDate, setStartDate] = useState(fixed?.startDate ?? '');
  const [endDate, setEndDate] = useState(fixed?.endDate ?? '');
  const [snapshot, setSnapshot] = useState(() => fixed
    ? generateTransitionWeeklyReport({ scopeId:'initial', records:actionRecords, period:fixed })
    : generateTransitionWeeklyReport({ scopeId: 'initial', records: actionRecords }));
  const [topic, setTopic] = useState<RadarDimensionKey | ''>('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [grant, setGrant] = useState<WeeklyShareGrant>();
  const [copyStatus, setCopyStatus] = useState('');
  const [copyPending, setCopyPending] = useState(false);
  const [periodError, setPeriodError] = useState('');
  const [edited, setEdited] = useState(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      revision.current += 1;
    };
  }, []);
  useEffect(() => {
    if (snapshot.context.sharingScopeId !== 'initial') reportHeading.current?.focus();
  }, [snapshot]);

  const feedback = snapshot.feedback;
  const topics = !edited && feedback.mode === 'education' ? feedback.forRadarDashboard.focusDimensions : [];
  const approvedText = topic && !edited ? authorizedWeeklyShareText(snapshot, topic, grant) : undefined;
  const preview = topic && !edited && previewOpen ? previewWeeklyShare(snapshot, topic) : undefined;

  function clearShare() {
    revision.current += 1;
    setGrant(undefined);
    setPreviewOpen(false);
    setCopyStatus('');
  }

  function edit() {
    clearShare();
    setEdited(true);
    setTopic('');
    setPeriodError('');
  }

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearShare();
    setTopic('');
    const period = startDate || endDate ? { startDate, endDate } : undefined;
    const validPeriod = !period || isWeeklyPeriod(period);
    const nextReport = generateTransitionWeeklyReport({
      reflection, period: validPeriod ? period : undefined, scopeId: 'weekly-' + revision.current,
      records: actionRecords,
    });
    if (!validPeriod && nextReport.feedback.mode !== 'safety') {
      setPeriodError('請填好開始與結束日期，結束日期不能早於開始日期。');
      return;
    }
    setPeriodError('');
    setSnapshot(nextReport);
    setEdited(false);
  }

  function approve() {
    if (!topic || edited || !previewOpen) return;
    const nextGrant = weeklyShareGrant(snapshot, topic);
    if (!nextGrant) return;
    revision.current += 1;
    setGrant(nextGrant);
    setPreviewOpen(false);
    setCopyStatus('已允許分享這個主題。');
  }

  async function copySummary() {
    if (!topic || edited || activeCopy.current !== null) return;
    const text = authorizedWeeklyShareText(snapshot, topic, grant);
    if (!text) return;
    const request = revision.current;
    activeCopy.current = request;
    setCopyPending(true);
    setCopyStatus('');
    try {
      await navigator.clipboard.writeText(text);
      if (revision.current === request) setCopyStatus('已複製核准的摘要。');
    } catch {
      if (revision.current === request) setCopyStatus('瀏覽器未允許複製，請檢查剪貼簿權限。');
    } finally {
      if (activeCopy.current === request) {
        activeCopy.current = null;
        if (mounted.current) setCopyPending(false);
      }
    }
  }

  return (
    <div className="space-y-5 font-sans text-sm">
      <form onSubmit={generate} className="space-y-4 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-5 sm:p-6">
        <h3 className="text-base font-extrabold">回顧這段時間</h3>
        {!fixed && <fieldset className="flex flex-wrap gap-3">
          <legend className="mb-2 font-semibold">週報日期區間（選填）</legend>
          <label className="flex flex-col gap-1">開始日期
            <input type="date" value={startDate} onChange={event => { edit(); setStartDate(event.target.value); }} className={control} />
          </label>
          <label className="flex flex-col gap-1">結束日期
            <input type="date" value={endDate} onChange={event => { edit(); setEndDate(event.target.value); }} className={control} />
          </label>
        </fieldset>}
        <label className="block font-semibold" htmlFor={id + '-reflection'}>這段時間，你想回顧哪一件事？（選填）</label>
        <textarea id={id + '-reflection'} rows={3} maxLength={500} value={reflection}
          onChange={event => { edit(); setReflection(event.target.value); }}
          aria-describedby={id + '-help'} className={control + ' block w-full text-base'} />
        <p id={id + '-help'} className="text-xs text-[var(--text-muted)]">
          可以只寫自己想回顧的事情，不需填姓名或學號。談心原文與語音草稿不會帶入週報。
        </p>
        {periodError && <p role="alert" className="text-stone-800">{periodError}</p>}
        <button type="submit" className={primary}>整理我的週報</button>
      </form>

      {feedback.mode === 'safety' ? (
        <section aria-label="安全求助" className="space-y-2 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-5">
          <h3 ref={reportHeading} tabIndex={-1} className="text-base font-extrabold">安全求助</h3>
          <p>{feedback.safetyAlert.guidance}</p>
          <p>可以這樣開口：「{feedback.forCompanion.adultHelpOpening}」</p>
        </section>
      ) : edited ? (
        <p role="status" className="rounded-2xl border border-[var(--border-soft)] bg-white p-4">內容已變更。重新整理週報後才能預覽分享。</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <article aria-label="學生週報" className="min-w-0 space-y-4 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-5 leading-relaxed sm:p-6">
            <h3 ref={reportHeading} tabIndex={-1} className="flex items-center gap-2 text-base font-extrabold">
              <Mail aria-hidden="true" className="size-5 text-[var(--color-primary)]" />給自己的週報
            </h3>
            {fixed ? <><PrivateSuggestion.Consumer>{slot=>slot}</PrivateSuggestion.Consumer><p>{fixed.startDate} 至 {fixed.endDate}</p></> : (
            <p className="text-xs text-[var(--text-muted)]">
              {snapshot.context.period ? snapshot.context.period.startDate + ' 至 ' + snapshot.context.period.endDate : '尚未設定日期區間'}
            </p>
            )}
            <p>{feedback.forRadarDashboard.empathyOpening}</p>
            <div className="rounded-2xl border border-[var(--border-warm)] bg-white p-4">
              <h4 className="font-extrabold">行動紀錄</h4>
              <p className="mt-2">{feedback.forWeeklyReport.studentFeedback.effortSummary}</p>
              {feedback.forWeeklyReport.studentFeedback.recordStatus !== 'in_period' &&
                <p className="mt-1 text-[var(--text-muted)]">目前尚無可核對日期的行動紀錄。</p>}
              {!!feedback.forWeeklyReport.studentFeedback.actionEvidence.length && (
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {feedback.forWeeklyReport.studentFeedback.actionEvidence.map(item => <li key={item}>{item}</li>)}
                </ul>
              )}
            </div>
            <div>
              <h4 className="font-extrabold">適應支持焦點</h4>
              <p className="mt-1">{feedback.forWeeklyReport.studentFeedback.adaptationFocus}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {feedback.forRadarDashboard.microTasks.map(action => <li key={action.text}>{action.text}</li>)}
              </ul>
              <p className="mt-2">{feedback.forWeeklyReport.studentFeedback.reflectionPrompt}</p>
            </div>
            <p>{feedback.forWeeklyReport.studentFeedback.encouragement}</p>
            {!!feedback.trace.ruleTrace.length && (
              <details className="border-t border-[var(--border-warm)] pt-2 text-xs text-[var(--text-muted)]">
                <summary className={"cursor-pointer font-semibold " + focusRing}>教育設計依據</summary>
                <p className="mt-2">規則版本 {feedback.trace.rulesVersion}。建議供你選擇與反思。</p>
                <ul className="list-disc pl-4">{feedback.trace.ruleTrace.map(({ ruleId }) => <li key={ruleId} className="break-all">{ruleId}</li>)}</ul>
              </details>
            )}
          </article>

          <article aria-label="親師支持摘要" className="min-w-0 space-y-4 rounded-3xl border border-[var(--border-soft)] bg-white p-5 leading-relaxed sm:p-6">
            <h3 className="flex items-center gap-2 text-base font-extrabold">
              <HeartHandshake aria-hidden="true" className="size-5 text-[var(--color-primary)]" />親師支持摘要
            </h3>
            <p className="font-semibold">{approvedText ? '已授權：限這次的單一主題' : '尚未授權分享'}</p>
            {!approvedText && feedback.forWeeklyReport.parentSupport.status === 'withheld' && <p>{feedback.forWeeklyReport.parentSupport.generalSupport}</p>}
            {topics.length > 0 && (
              <div className="space-y-2">
                <label htmlFor={id + '-topic'} className="block font-semibold">選擇一個支持主題（選填）</label>
                <select ref={topicSelect} id={id + '-topic'} value={topic} className={control + ' max-w-full'}
                  onChange={event => { clearShare(); setTopic(event.target.value as RadarDimensionKey | ''); }}>
                  <option value="">尚未選擇主題</option>
                  {topics.map(key => <option value={key} key={key}>{focusNames[key]}</option>)}
                </select>
                {topic && !previewOpen && !approvedText && (
                  <div><button type="button" className={control} onClick={() => setPreviewOpen(true)}>預覽摘要</button></div>
                )}
              </div>
            )}
            {preview && !approvedText && (
              <div aria-label="未授權預覽" className="space-y-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-4">
                <p className="font-extrabold">未授權預覽 · 先給你確認</p>
                <p>{preview.supportFocus}</p>
                <p>{preview.homeStrategy}</p>
                <p>{preview.encouragement}</p>
                <button type="button" onClick={approve} className={primary}>確認授權這個主題</button>
              </div>
            )}
            {approvedText && (
              <div aria-label="已授權摘要" className="space-y-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page)] p-4">
                <p className="whitespace-pre-line">{approvedText}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void copySummary()} disabled={copyPending}
                    className={primary + ' inline-flex items-center gap-2 disabled:opacity-50'}>
                    <Copy aria-hidden="true" className="size-4" />複製核准摘要
                  </button>
                  <button type="button" className={control} onClick={() => {
                    clearShare();
                    setCopyStatus('已撤回授權並清除預覽。');
                    topicSelect.current?.focus();
                  }}>撤回授權</button>
                </div>
              </div>
            )}
            <p role="status" className="text-xs font-semibold text-[var(--color-primary)]">{copyStatus}</p>
            <p className="text-xs text-[var(--text-muted)]">授權只適用於本次摘要。撤回無法收回先前已複製或傳給他人的文字。</p>
          </article>
        </div>
      )}
    </div>
  );
}
