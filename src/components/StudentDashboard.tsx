import React, { useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  PointElement,
  RadialLinearScale,
  Tooltip,
  type ChartOptions,
} from 'chart.js';
import { Radar } from 'react-chartjs-2';
import {
  Award,
  CheckCircle2,
  Circle,
  Flame,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { DIMENSION_MAP, DIMENSIONS } from '../data/initialData';
import { TransitionInsightsCard } from './TransitionInsightsCard';
import { analyzeCompanionTurn } from '../services/transitionInsights/companionIntegration';
import { isCompletedActionDate, localCalendarDate } from '../services/transitionInsights/actionEvidence';
import {
  MicroTask,
  ProgressLogEntry,
  RadarDimensionKey,
  RadarScores,
} from '../types/village';

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

interface StudentDashboardProps {
  growthDate?: string;
  scores?: RadarScores;
  baselineScores?: RadarScores;
  tasks: MicroTask[];
  logs: ProgressLogEntry[];
  level?: number;
  xp?: number;
  nextLevelXp?: number;
  onToggleTask: (taskId: string) => void;
  onAddCustomProgress: (text: string, dimension: RadarDimensionKey, points?: number, occurredOn?: string) => void;
  onResetDemo?: () => void;
  onGoToReport: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  growthDate,
  scores,
  baselineScores,
  tasks,
  logs,
  level,
  xp,
  nextLevelXp,
  onToggleTask,
  onAddCustomProgress,
  onResetDemo,
  onGoToReport,
}) => {
  const [customText, setCustomText] = useState('');
  const [occurredOn, setOccurredOn] = useState('');
  const [confirmedAction, setConfirmedAction] = useState(false);
  const [localDimension, setLocalDimension] = useState<RadarDimensionKey>('time');
  const [justAdded, setJustAdded] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    text: string;
    abilityLabel?: string;
    points?: number;
  } | null>(null);

  const completedCount = tasks.filter((t) => t.completed).length;
  const allDone = tasks.length > 0 && completedCount === tasks.length;

  const totalGrowth = useMemo(() => {
    if (!scores || !baselineScores) return;
    return DIMENSIONS.reduce(
      (sum, d) => sum + Math.max(0, scores[d.key] - baselineScores[d.key]),
      0
    );
  }, [scores, baselineScores]);

  const adventurerTitle = useMemo(() => {
    if (level === undefined) return;
    if (level >= 4) return '星光破關見習生';
    if (level >= 3) return '晨曦穩步探索者';
    if (level >= 2) return '微光新手旅人';
    return '剛踏入村莊的勇者';
  }, [level]);
  void adventurerTitle;

  const topGrowthDim = useMemo(() => {
    if (!scores || !baselineScores) return;
    return DIMENSIONS.map((d) => ({
      ...d,
      delta: Math.max(0, scores[d.key] - baselineScores[d.key]),
    })).sort((a, b) => b.delta - a.delta)[0];
  }, [scores, baselineScores]);

  const radarData = useMemo(
    () => ({
      labels: DIMENSIONS.map((d) => d.shortLabel),
      datasets: [
        {
          label: '今天的自己',
          data: scores ? DIMENSIONS.map((d) => scores[d.key]) : [],
          backgroundColor: 'rgba(46, 111, 94, 0.28)',
          borderColor: '#2E6F5E',
          borderWidth: 2.5,
          pointBackgroundColor: '#2E6F5E',
          pointBorderColor: '#FFFFFF',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
        {
          label: '昨天的基準線',
          data: baselineScores ? DIMENSIONS.map((d) => baselineScores[d.key]) : [],
          backgroundColor: 'rgba(217, 119, 54, 0.16)',
          borderColor: '#D97736',
          borderWidth: 2,
          borderDash: [5, 5],
          pointBackgroundColor: '#D97736',
          pointBorderColor: '#FFFFFF',
          pointRadius: 3,
        },
      ],
    }),
    [scores, baselineScores]
  );

  const radarOptions: ChartOptions<'radar'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          min: 20,
          max: 100,
          ticks: {
            stepSize: 20,
            display: false,
          },
          grid: {
            color: '#E6E2D8',
          },
          angleLines: {
            color: '#E6E2D8',
          },
          pointLabels: {
            color: '#5B5F66',
            padding: 8,
            font: {
              family: "'Noto Sans TC', sans-serif",
              size: 11,
              weight: 700,
            },
          },
        },
      },
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 14,
            boxWidth: 8,
            boxHeight: 8,
            color: '#646A73',
            font: {
              family: "'Noto Sans TC', sans-serif",
              size: 12,
              weight: 600,
            },
          },
        },
        tooltip: {
          backgroundColor: 'rgba(41, 37, 36, 0.92)',
          padding: 10,
          cornerRadius: 10,
          callbacks: {
            label: (ctx) => {
              const label = ctx.dataset.label ?? '';
              const value = typeof ctx.raw === 'number' ? ctx.raw : 0;
              return `${label}：${value} 分`;
            },
          },
        },
      },
    }),
    []
  );

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed) return;
    const safety = analyzeCompanionTurn(trimmed, 'socratic', 'text');
    if (safety.mode === 'safety') {
      setAiFeedback({ type: 'warning', text: safety.safetyAlert.guidance });
      return;
    }
    const date = occurredOn || growthDate || localCalendarDate();
    if (!confirmedAction || !isCompletedActionDate(date)) {
      setAiFeedback({ type: 'warning', text: '請選擇有效的行動日期，並確認是你已經完成的事。' });
      return;
    }

    // The preview uses the student's selected category. The existing network classifier
    // is intentionally not invoked in this phase, even if an API key has been configured.
    const dim = DIMENSION_MAP[localDimension];
    const points = 4;
    onAddCustomProgress(trimmed, dim.key, points, date);
    setCustomText('');
    setOccurredOn('');
    setConfirmedAction(false);
    setJustAdded(true);
    setAiFeedback({
      type: 'success', text: growthDate ? '已加入當日紀錄，請查看上方保存狀態。' : '已記下你確認完成的小行動。分類與分數只用於原有的遊戲化回饋。',
      abilityLabel: dim.label, points,
    });
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  const xpPercent = xp !== undefined && nextLevelXp !== undefined && Math.min(100, Math.round((xp / Math.max(1, nextLevelXp)) * 100));

  return (
    <div className="space-y-6">
      {/* Top RPG Adventurer Banner */}
      {!growthDate && topGrowthDim && totalGrowth !== undefined && (
      <section className="relative overflow-hidden rounded-3xl border border-[var(--border-warm)] bg-morning-wash p-6 shadow-xs sm:p-7">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--color-accent)]">
              <Shield className="h-3.5 w-3.5" />
              <span>🛡️ 只跟昨天的自己比</span>
            </div>
            <h2 className="text-2xl font-extrabold leading-snug text-stone-800 sm:text-3xl">
              早安冒險者！今天也來收集微進步 ✨
            </h2>
            <p className="max-w-2xl text-[16px] leading-relaxed text-stone-600">
              完成一個小任務，你的能力值就會 +UP！
            </p>
            {topGrowthDim && topGrowthDim.delta > 0 && (
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700">
                🌟 今日亮點：{topGrowthDim.shortLabel} +{topGrowthDim.delta}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-stretch">
            <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-card)] px-4 py-3 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                <Flame className="h-4 w-4 text-[var(--color-warm-amber)]" />
                <span>今日累積微成長</span>
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[var(--color-warm-orange)]">
                +{totalGrowth}
                <span className="ml-1 text-xs font-bold text-stone-500">點</span>
              </div>
              <p className="mt-1 text-[11px] text-stone-500">比昨天更前進的總分</p>
            </div>

            <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-card)] px-4 py-3 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                <Award className="h-4 w-4 text-[var(--color-warm-amber)]" />
                <span className="text-[var(--color-warm-orange)]">等級 Lv.{level}</span>
              </div>
              <div className="mt-2 h-2.5 w-full min-w-[120px] overflow-hidden rounded-full bg-[var(--border-soft)]">
                <div
                  className="h-full rounded-full bg-[var(--color-primary)] transition-all duration-500"
                  style={{ width: `${xpPercent}%` }}
                  aria-label={`經驗值 ${xpPercent}%`}
                />
              </div>
              <p className="mt-1 text-[11px] text-stone-500">EXP {xp} / {nextLevelXp}</p>
            </div>
          </div>
        </div>
      </section>)}

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Micro Tasks + Quick Win Logger */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-6 shadow-xs sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-extrabold text-stone-800">🎯 {growthDate ? growthDate + ' 任務' : '今日任務'}</h3>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700">已完成 {completedCount}/{tasks.length}</span>
                </div>
                <p className="mt-2 text-[15px] leading-relaxed text-stone-600">{growthDate ? '點一下記錄完成，再點一次取消。' : '點一下打卡，能力值立刻 +UP！'}</p>
              </div>
              {!growthDate && (<button
                type="button"
                onClick={onResetDemo}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-page)] hover:text-[var(--text-main)] cursor-pointer"
                title="把任務和紀錄恢復成範例狀態"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重置範例</span>
              </button>)}
            </div>

            {allDone && (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                太棒了！今天的微任務都完成了。你可以再記一件「小進步」，或去看看溫暖週報怎麼把努力翻譯給家人。
              </div>
            )}

            <div className="mt-4 space-y-2.5">
              {tasks.map((task) => {
                const dim = DIMENSION_MAP[task.dimension];
                return (
                  <button
                    key={task.id}
                    type="button"
                    aria-pressed={task.completed}
                    aria-label={`${task.completed ? '取消完成' : '完成'}任務：${task.title}`}
                    onClick={() => onToggleTask(task.id)}
                    className={`group flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                      task.completed
                        ? 'border-[var(--color-primary)]/35 bg-[color-mix(in_srgb,var(--color-primary)_8%,white)]'
                        : 'border-[var(--border-soft)] bg-[var(--bg-card)] hover:border-[var(--color-primary)]/50 hover:bg-[var(--bg-page)]'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {task.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-[var(--color-primary)]" />
                      ) : (
                        <Circle className="h-5 w-5 text-[var(--border-soft)] group-hover:text-[var(--color-accent)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <span
                          className={`text-sm font-bold leading-snug ${
                            task.completed
                              ? 'text-[var(--color-primary)] line-through decoration-[var(--color-primary)]/40'
                              : 'text-[var(--text-main)]'
                          }`}
                        >
                          {task.title}
                        </span>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${dim.bgClass} ${dim.textClass} ${dim.borderClass}`}
                        >
                          {dim.shortLabel}{!growthDate && ` +${task.points} EXP`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-stone-500">{task.description}</p>
                      <p className="mt-2 text-[11px] font-medium text-stone-400">
                        {task.completed ? '已記錄這一步，做得很好' : growthDate ? '點一下記錄這項行動' : '點擊打卡，為今天的自己加一分'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Micro-Progress Form */}
          <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-6 shadow-xs sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-main)]">
                <Sparkles className="h-5 w-5 text-[var(--color-accent)]" />
                <span>記下一件「今日小進步」</span>
              </h3>
              {!growthDate && (<span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-700">📝 +4 EXP</span>)}
            </div>
            <p className="mt-2 text-[15px] leading-relaxed text-stone-600">
              寫下你已經做到的一件小事，也可以補登過去完成的行動。
            </p>

            <form onSubmit={handleSubmitCustom} className="mt-4 space-y-3 font-sans">
              <div>
                <label htmlFor="custom-progress" className="mb-2 block text-sm font-bold text-stone-700">
                  我今天的一小步
                </label>
                <input
                  id="custom-progress"
                  type="text"
                  value={customText}
                  onChange={(e) => {
                    if (growthDate && !occurredOn) setOccurredOn(growthDate);
                    setCustomText(e.target.value);
                    setConfirmedAction(false);
                    if (aiFeedback) setAiFeedback(null);
                  }}
                  maxLength={60}
                  placeholder="例：我今天整理了英文單字 10 分鐘"
                  className="w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-card)] px-4 py-3 text-[16px] text-[var(--text-main)] outline-none transition placeholder:text-stone-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15"
                />
                <div className="mt-2 flex justify-between text-xs text-stone-500">
                  <span>請用一句話說明你做了什麼</span>
                  <span>{customText.trim().length}/60</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 text-sm">
                <label className="flex flex-col gap-1 font-semibold">行動日期（留空表示{growthDate ?? '今天'}）
                  <input type="date" value={occurredOn} max={localCalendarDate()}
                    onChange={event => { setOccurredOn(event.target.value || (customText ? growthDate ?? '' : '')); setConfirmedAction(false); }}
                    className="rounded-xl border border-[var(--border-soft)] px-3 py-2" />
                </label>
                <label className="flex flex-col gap-1 font-semibold">選擇行動分類
                  <select value={localDimension} onChange={event => setLocalDimension(event.target.value as RadarDimensionKey)}
                    className="rounded-xl border border-[var(--border-soft)] px-3 py-2">
                    {DIMENSIONS.map(dim => <option key={dim.key} value={dim.key}>{dim.label}</option>)}
                  </select>
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={confirmedAction} onChange={event => setConfirmedAction(event.target.checked)} />
                我確認自己已完成這項行動
              </label>
              <p className="text-xs text-[var(--text-muted)]">目前使用本機分類，文字不會送往分類服務。</p>

              {aiFeedback && (
                <div
                  className={`rounded-2xl border px-4 py-3 text-[15px] ${
                    aiFeedback.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : aiFeedback.type === 'warning'
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  {aiFeedback.type === 'success' && aiFeedback.abilityLabel ? (
                    <p className="font-bold">🎯 行動分類：{aiFeedback.abilityLabel}{!growthDate && ` +${aiFeedback.points ?? 4} EXP`}</p>
                  ) : null}
                  <p className={aiFeedback.type === 'success' && aiFeedback.abilityLabel ? 'mt-1 leading-relaxed' : 'leading-relaxed'}>
                    {aiFeedback.text}
                  </p>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!customText.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-[15px] font-extrabold text-white shadow-xs transition hover:bg-[var(--color-primary-hover)] hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>{justAdded ? '✅ 已記錄！' : '＋ 記錄這個小進步'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right: Radar Chart + Dimension Breakdown + Logs */}
        <div className="space-y-6 lg:col-span-6">
          {!growthDate && scores && baselineScores && (
          <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-5 shadow-xs sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-extrabold text-stone-800">
                  <TrendingUp className="h-5 w-5 text-[var(--color-primary)]" />
                  <span>個人微進步雷達圖</span>
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">
                  <span className="font-semibold text-[var(--color-primary)]">綠色實線</span>是今天的你，
                  <span className="font-semibold text-[var(--color-accent)]">橘色虛線</span>是昨天的基準線。
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToReport}
                className="inline-flex items-center justify-center rounded-xl border border-[var(--border-soft)] bg-white px-3 py-2 text-xs font-bold text-[var(--text-main)] transition hover:bg-[var(--accent-soft)] cursor-pointer"
              >
                看本週溫暖週報 →
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-[var(--border-soft)] bg-[linear-gradient(180deg,#FCFCFA_0%,#FFFFFF_100%)] px-2 py-3 sm:px-4">
              <div className="h-[280px] w-full sm:h-[340px]">
                <Radar data={radarData} options={radarOptions} />
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-stone-500">
              小提醒：每個向度滿分 100 分，這張圖只用來看「自己的變化」，不是拿來跟同學比較。
            </p>

            {/* 5 Dimension Score Cards */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
              {DIMENSIONS.map((d) => {
                const current = scores[d.key];
                const delta = current - baselineScores[d.key];
                const capped = current >= 100;
                return (
                  <div
                    key={d.key}
                    className={`rounded-2xl border p-3 text-center ${d.bgClass} ${d.borderClass}`}
                  >
                    <div className={`text-[11px] font-bold ${d.textClass}`}>{d.shortLabel}</div>
                    <div className="mt-1 text-xl font-extrabold text-stone-800">{current}</div>
                    <div className={`mt-0.5 text-[11px] font-bold ${delta > 0 ? 'text-[var(--color-primary)]' : 'text-stone-500'}`}>
                      {delta > 0 ? `比昨天 +${delta}` : '跟昨天一樣穩'}
                    </div>
                    <p className="mt-1 text-[10px] leading-snug text-stone-500">
                      {capped ? '已到滿分，維持就很棒' : d.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>)}

          <TransitionInsightsCard />

          {/* Progress Log */}
          <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-stone-800">冒險日誌：你的努力軌跡</h3>
                <p className="mt-1 text-xs text-stone-500">{growthDate ?? '每一筆小紀錄，都是之後溫暖週報的素材。'}</p>
              </div>
              <span className="rounded-full bg-[var(--bg-page)] px-2.5 py-1 text-[11px] font-semibold text-stone-500">
                共 {logs.length} 筆
              </span>
            </div>

            <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1 font-sans">
              {logs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-soft)] bg-[var(--bg-page)] px-4 py-6 text-center">
                  <p className="text-sm font-semibold text-stone-700">還沒有紀錄，也沒關係</p>
                  <p className="mt-1 text-xs leading-relaxed text-stone-500">
                    從一個最小的任務開始就好。完成後，這裡會留下你努力的足跡。
                  </p>
                </div>
              ) : (
                logs.map((entry) => {
                  const dim = DIMENSION_MAP[entry.dimension];
                  return (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--border-soft)] bg-white px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-relaxed text-stone-700">{entry.text}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-stone-400">
                          <span>{entry.evidenceOrigin === 'student_self_report' && entry.occurredOn
                            ? entry.occurredOn + ' · 自我確認' : entry.timestamp}</span>
                          <span aria-hidden="true">•</span>
                          <span>{entry.source === 'task' ? '任務打卡' : entry.source === 'ai' ? 'AI 陪伴加分' : '自己記錄'}</span>
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${dim.bgClass} ${dim.textClass}`}>
                        {dim.shortLabel}{!growthDate && ` +${entry.points}`}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
