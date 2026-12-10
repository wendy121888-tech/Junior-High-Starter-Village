import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  HeartHandshake,
  Loader2,
  Mail,
  MessageSquareQuote,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { DIMENSIONS } from '../data/initialData';
import { generateWeeklyReport } from '../services/aiService';
import {
  MicroTask,
  ProgressLogEntry,
  RadarScores,
  WeeklyReportData,
} from '../types/village';

interface WeeklyReportProps {
  scores: RadarScores;
  baselineScores: RadarScores;
  tasks: MicroTask[];
  logs: ProgressLogEntry[];
  apiKey: string;
}

export const WeeklyReport: React.FC<WeeklyReportProps> = ({
  scores,
  baselineScores,
  tasks,
  logs,
  apiKey,
}) => {
  const [report, setReport] = useState<WeeklyReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');

  const completedTasks = useMemo(() => tasks.filter((t) => t.completed), [tasks]);
  const totalGrowth = useMemo(
    () =>
      DIMENSIONS.reduce(
        (sum, d) => sum + Math.max(0, scores[d.key] - baselineScores[d.key]),
        0
      ),
    [scores, baselineScores]
  );
  const topGrowth = useMemo(() => {
    const ranked = DIMENSIONS.map((d) => ({
      ...d,
      delta: Math.max(0, scores[d.key] - baselineScores[d.key]),
    })).sort((a, b) => b.delta - a.delta)[0];
    return ranked;
  }, [scores, baselineScores]);
  const hasAnyProgress = completedTasks.length > 0 || logs.length > 0 || totalGrowth > 0;

  const handleGenerate = useCallback(async () => {
    setLoading(true);
    setCopyError('');
    try {
      const data = await generateWeeklyReport(scores, baselineScores, tasks, logs, apiKey);
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [scores, baselineScores, tasks, logs, apiKey]);

  useEffect(() => {
    if (!report) {
      void handleGenerate();
    }
  }, [report, handleGenerate]);

  const handleCopyForParents = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.parentBridge.shareText);
      setCopied(true);
      setCopyError('');
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = report.parentBridge.shareText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopied(true);
        setCopyError('');
        window.setTimeout(() => setCopied(false), 2400);
      } catch {
        setCopyError('這個瀏覽器暫時無法自動複製，你可以手動選取下方文字內容後複製。');
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Aggregation Header */}
      <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--color-accent)]">
              <HeartHandshake className="h-3.5 w-3.5" />
              <span>親子溝通橋樑・把努力翻譯成看得見的話</span>
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-stone-800 sm:text-2xl">AI 溫暖週報生成器</h2>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-stone-600">
                系統會把你這週的微任務、努力紀錄與雷達圖變化，整理成「給自己的鼓勵」和「給家長的溝通建議」。
                重點不是分數排名，而是看見你怎麼一步步前進。
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3 py-2.5">
                <div className="text-[11px] font-semibold text-stone-500">完成微任務</div>
                <div className="mt-1 text-lg font-extrabold text-stone-800">{completedTasks.length} <span className="text-xs font-bold text-stone-500">項</span></div>
              </div>
              <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3 py-2.5">
                <div className="text-[11px] font-semibold text-stone-500">努力紀錄</div>
                <div className="mt-1 text-lg font-extrabold text-stone-800">{logs.length} <span className="text-xs font-bold text-stone-500">筆</span></div>
              </div>
              <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3 py-2.5">
                <div className="text-[11px] font-semibold text-stone-500">雷達圖總成長</div>
                <div className="mt-1 text-lg font-extrabold text-[var(--color-primary)]">+{totalGrowth} <span className="text-xs font-bold text-stone-500">點</span></div>
              </div>
              <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3 py-2.5">
                <div className="text-[11px] font-semibold text-stone-500">最亮亮點</div>
                <div className="mt-1 text-sm font-extrabold text-stone-800">
                  {topGrowth && topGrowth.delta > 0 ? `${topGrowth.shortLabel} +${topGrowth.delta}` : '正在累積中'}
                </div>
              </div>
            </div>
          </div>

          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-4">
            <p className="text-xs font-bold text-[var(--text-warm)]">使用小提醒</p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[var(--text-warm)]">
              <li>• 先在儀表板完成任務或記錄小進步，週報會更貼近你的真實狀況。</li>
              <li>• 週報可以當作跟家長開口的起點，不需要一次把壓力全部講完。</li>
            </ul>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>正在整理你的本週故事…</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  <span>{report ? '依最新紀錄重新生成週報' : '生成我的溫暖週報'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {!hasAnyProgress && !loading && (
          <div className="mt-4 rounded-2xl border border-dashed border-[var(--border-warm)] bg-[var(--bg-warm-soft)] px-4 py-3 text-sm leading-relaxed text-[var(--text-warm)]">
            目前還沒有太多紀錄也沒關係。你可以先回到「新手村雷達圖」完成 1 個小任務，再回來生成週報，內容會更有溫度也更具體。
          </div>
        )}
      </section>

      {loading && !report && (
        <section className="rounded-3xl border border-[var(--border-soft)] bg-white p-8 text-center shadow-xs">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-[var(--color-primary)]" />
          <p className="mt-3 text-sm font-semibold text-stone-700">正在把你的努力整理成溫暖週報…</p>
          <p className="mt-1 text-xs text-stone-500">通常只需要幾秒鐘。</p>
        </section>
      )}

      {report && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Card 1: Student Adventure Badge Letter */}
          <article className="flex flex-col rounded-3xl border border-dashed border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-5 shadow-xs sm:p-6 xl:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-peach-soft)] px-3 py-1 text-xs font-extrabold text-[var(--text-warm)]">
                <Mail className="h-3.5 w-3.5 text-[var(--color-warm-orange)]" />
                <span>給學生的冒險徽章信</span>
              </span>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">生成於 {report.generatedAt}</span>
            </div>

            <div className="mt-5 flex items-center gap-4 rounded-2xl border border-dashed border-[var(--border-warm)] bg-[var(--bg-peach-soft)] p-4 shadow-xs">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-3xl animate-float" aria-hidden="true">
                {report.studentLetter.badgeEmoji}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-warm)]">
                  <Award className="h-3.5 w-3.5 text-[var(--color-warm-amber)]" />
                  <span>本週解鎖榮譽徽章</span>
                </div>
                <div className="mt-0.5 text-base font-extrabold leading-snug text-stone-800">{report.studentLetter.badgeName}</div>
              </div>
            </div>

            <h3 className="mt-5 text-lg font-extrabold leading-snug text-stone-800 sm:text-xl">{report.studentLetter.title}</h3>
            <p className="mt-3 text-sm leading-7 text-[var(--text-warm)]">{report.studentLetter.narrative}</p>

            <div className="mt-5 rounded-2xl border border-dashed border-[var(--border-warm)] bg-white/70 p-4">
              <div className="text-xs font-extrabold text-[var(--text-warm)]">本週你克服的新手村關卡</div>
              {report.studentLetter.conqueredChallenges.length > 0 ? (
                <ul className="mt-3 space-y-2.5">
                  {report.studentLetter.conqueredChallenges.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm leading-relaxed text-[var(--text-warm)]">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-warm-amber)]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-warm)]">
                  這週還在暖身也很好。先從一個小任務開始，下一份週報就會幫你記下第一個突破。
                </p>
              )}
            </div>

            <div className="mt-5 rounded-2xl border border-dashed border-[var(--border-warm)] bg-[var(--bg-warm-soft)] px-4 py-3 text-sm font-semibold leading-relaxed text-[var(--text-warm)]">
              <span className="mr-1" aria-hidden="true">🧭</span>
              {report.studentLetter.nextWeekQuest}
            </div>
          </article>

          {/* Card 2: Parent Warm Communication Translator */}
          <article className="flex flex-col rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-5 shadow-xs sm:p-6 xl:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-accent)]">
                <HeartHandshake className="h-3.5 w-3.5" />
                <span>給家長的溫暖溝通翻譯機</span>
              </span>
              <span className="rounded-full border border-[var(--border-soft)] bg-white px-2.5 py-1 text-[11px] font-bold text-[var(--color-primary)]">
                {report.isLiveAI ? 'Gemini 即時生成' : '示範模式（可直接體驗）'}
              </span>
            </div>

            <h3 className="mt-5 text-lg font-extrabold leading-snug text-stone-800 sm:text-xl">{report.parentBridge.headline}</h3>
            <p className="mt-3 text-sm leading-7 text-stone-700">{report.parentBridge.effortTranslation}</p>

            <div className="mt-4 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-4">
              <div className="text-xs font-extrabold text-[var(--color-primary)]">這週看得見的努力（不是只有分數）</div>
              {report.parentBridge.highlightPoints.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {report.parentBridge.highlightPoints.map((pt, idx) => (
                    <p key={idx} className="flex items-start gap-2 text-sm leading-relaxed text-stone-700">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-primary)]" />
                      <span>{pt}</span>
                    </p>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm leading-relaxed text-stone-700">目前還沒有足夠紀錄，先從一個小行動開始就很值得肯定。</p>
              )}
            </div>

            <div className="mt-5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-800">
                <MessageSquareQuote className="h-4 w-4 text-[var(--color-warm-orange)]" />
                <span>給家長的 3 句「非比較式鼓勵」對話範本</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-stone-500">可以直接照念，或改成家裡平常說話的語氣。</p>
              <div className="mt-3 space-y-2.5">
                {report.parentBridge.encouragementTemplates.map((quote, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-dashed border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-3.5 text-sm leading-relaxed font-medium text-[var(--text-warm)] shadow-xs"
                  >
                    <span className="mr-2 inline-block rounded-md bg-[var(--bg-peach-soft)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--text-warm)]">
                      範本 {idx + 1}
                    </span>
                    {quote}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 space-y-2">
              <button
                type="button"
                onClick={handleCopyForParents}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold shadow-sm transition cursor-pointer ${
                  copied
                    ? 'bg-[var(--color-primary-hover)] text-white'
                    : 'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>已複製！可以貼到 LINE 或訊息傳給家人</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>一鍵複製，傳給家人</span>
                  </>
                )}
              </button>
              {copyError && (
                <p className="text-xs leading-relaxed text-amber-700">{copyError}</p>
              )}
              <p className="text-[11px] leading-relaxed text-stone-500">
                複製內容包含本週亮點與 3 句鼓勵範本，方便直接分享。
              </p>
            </div>
          </article>
        </div>
      )}
    </div>
  );
};
