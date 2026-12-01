import React, { useCallback, useEffect, useState } from 'react';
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

  const completedTasks = tasks.filter((t) => t.completed);
  const totalGrowth = DIMENSIONS.reduce(
    (sum, d) => sum + Math.max(0, scores[d.key] - baselineScores[d.key]),
    0
  );

  const handleGenerate = useCallback(async () => {
    setLoading(true);
    const data = await generateWeeklyReport(
      scores,
      baselineScores,
      tasks,
      logs,
      apiKey
    );
    setReport(data);
    setLoading(false);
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
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback copy method if clipboard API is restricted
      const textarea = document.createElement('textarea');
      textarea.value = report.parentBridge.shareText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Aggregation Header */}
      <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
              <HeartHandshake className="h-3.5 w-3.5" />
              <span>親子溝通橋樑・回應 45.5% 渴望鼓勵而非責備的需求</span>
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-stone-800">
              AI 溫暖週報生成器
            </h2>
            <p className="mt-1 text-xs text-stone-500 sm:text-sm">
              自動彙整你目前完成的 {completedTasks.length} 項微任務、{logs.length} 筆努力紀錄與 +{totalGrowth} 點雷達圖微成長，轉譯成親子雙視角週報。
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-stone-800 px-5 py-3 text-xs font-bold text-amber-50 shadow-sm transition hover:bg-stone-900 disabled:opacity-50 cursor-pointer sm:text-sm"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>AI 正在編織溫暖週報…</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>依最新紀錄重新生成週報</span>
              </>
            )}
          </button>
        </div>
      </section>

      {report && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Card 1: Student Adventure Badge Letter */}
          <article className="flex flex-col justify-between rounded-3xl border border-amber-200 bg-gradient-to-b from-[#FFFDF7] to-[#FFF6E5] p-6 shadow-xs lg:col-span-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/70 px-3 py-1 text-xs font-extrabold text-amber-950">
                  <Mail className="h-3.5 w-3.5" />
                  <span>給學生的冒險徽章信</span>
                </span>
                <span className="text-[11px] font-medium text-stone-400">
                  生成於 {report.generatedAt}
                </span>
              </div>

              {/* Unlocked Badge Showcase */}
              <div className="mt-5 flex items-center gap-4 rounded-2xl border border-amber-200/80 bg-white/90 p-4 shadow-xs">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 text-3xl animate-float">
                  {report.studentLetter.badgeEmoji}
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[11px] font-bold text-amber-700">
                    <Award className="h-3.5 w-3.5" />
                    <span>本週解鎖榮譽徽章</span>
                  </div>
                  <div className="text-base font-extrabold text-stone-800">
                    {report.studentLetter.badgeName}
                  </div>
                </div>
              </div>

              <h3 className="mt-5 text-lg font-extrabold text-stone-800">
                {report.studentLetter.title}
              </h3>

              <p className="mt-3 text-sm leading-relaxed text-stone-700">
                {report.studentLetter.narrative}
              </p>

              <div className="mt-5 rounded-2xl border border-amber-200/70 bg-white/80 p-4">
                <div className="text-xs font-extrabold text-stone-700">
                  本週你克服的新手村關卡：
                </div>
                <ul className="mt-2.5 space-y-2">
                  {report.studentLetter.conqueredChallenges.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed text-stone-700 sm:text-sm"
                    >
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-5 rounded-2xl bg-amber-900/5 px-4 py-3 text-xs font-semibold text-amber-950">
              🧭 {report.studentLetter.nextWeekQuest}
            </div>
          </article>

          {/* Card 2: Parent Warm Communication Translator */}
          <article className="flex flex-col justify-between rounded-3xl border border-emerald-200 bg-gradient-to-b from-[#F9FDFB] to-[#EEF9F3] p-6 shadow-xs lg:col-span-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-200/70 px-3 py-1 text-xs font-extrabold text-emerald-950">
                  <HeartHandshake className="h-3.5 w-3.5" />
                  <span>給家長的溫暖溝通翻譯機</span>
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  {report.isLiveAI ? 'Gemini 生成' : '演示模式'}
                </span>
              </div>

              <h3 className="mt-5 text-lg font-extrabold text-stone-800">
                {report.parentBridge.headline}
              </h3>

              <p className="mt-2.5 text-sm leading-relaxed text-stone-700">
                {report.parentBridge.effortTranslation}
              </p>

              {/* Visible Effort Bullets */}
              <div className="mt-4 space-y-2 rounded-2xl border border-emerald-200/80 bg-white/85 p-4">
                <div className="text-xs font-extrabold text-emerald-900">
                  看得見的努力過程（非分數指標）：
                </div>
                {report.parentBridge.highlightPoints.map((pt, idx) => (
                  <p
                    key={idx}
                    className="flex items-start gap-2 text-xs leading-relaxed text-stone-700"
                  >
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    <span>{pt}</span>
                  </p>
                ))}
              </div>

              {/* 3 Non-Comparative Encouragement Templates */}
              <div className="mt-5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-800">
                  <MessageSquareQuote className="h-4 w-4 text-rose-500" />
                  <span>給爸媽的 3 句「非比較式鼓勵」對話範本：</span>
                </div>
                <div className="mt-2.5 space-y-2.5">
                  {report.parentBridge.encouragementTemplates.map((quote, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-rose-200/70 bg-white p-3.5 text-xs leading-relaxed font-medium text-stone-700 shadow-2xs sm:text-sm"
                    >
                      <span className="mr-1.5 inline-block rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-700">
                        範本 {idx + 1}
                      </span>
                      {quote}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={handleCopyForParents}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold shadow-sm transition cursor-pointer ${
                  copied
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>已複製溫暖週報！可以直接貼到 LINE 傳給爸媽</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>一鍵複製傳送給爸媽</span>
                  </>
                )}
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
};
