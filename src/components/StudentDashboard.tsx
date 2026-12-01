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
import {
  MicroTask,
  ProgressLogEntry,
  RadarDimensionKey,
  RadarScores,
} from '../types/village';

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

interface StudentDashboardProps {
  scores: RadarScores;
  baselineScores: RadarScores;
  tasks: MicroTask[];
  logs: ProgressLogEntry[];
  level: number;
  xp: number;
  nextLevelXp: number;
  onToggleTask: (taskId: string) => void;
  onAddCustomProgress: (text: string, dimension: RadarDimensionKey) => void;
  onResetDemo: () => void;
  onGoToReport: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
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
  const [customDim, setCustomDim] = useState<RadarDimensionKey>('comprehension');

  const completedCount = tasks.filter((t) => t.completed).length;

  const totalGrowth = useMemo(() => {
    return DIMENSIONS.reduce(
      (sum, d) => sum + Math.max(0, scores[d.key] - baselineScores[d.key]),
      0
    );
  }, [scores, baselineScores]);

  const adventurerTitle = useMemo(() => {
    if (level >= 4) return '星光破關見習生';
    if (level >= 3) return '晨曦穩步探索者';
    if (level >= 2) return '微光新手旅人';
    return '剛踏入村莊的勇者';
  }, [level]);

  const radarData = useMemo(
    () => ({
      labels: DIMENSIONS.map((d) => d.label),
      datasets: [
        {
          label: '今天的自己',
          data: DIMENSIONS.map((d) => scores[d.key]),
          backgroundColor: 'rgba(16, 185, 129, 0.22)',
          borderColor: 'rgba(5, 150, 105, 0.95)',
          borderWidth: 2.5,
          pointBackgroundColor: '#059669',
          pointBorderColor: '#FFFFFF',
          pointBorderWidth: 2,
          pointRadius: 4.5,
          pointHoverRadius: 6,
        },
        {
          label: '昨日的自己（基準線）',
          data: DIMENSIONS.map((d) => baselineScores[d.key]),
          backgroundColor: 'rgba(245, 158, 11, 0.08)',
          borderColor: 'rgba(217, 119, 6, 0.65)',
          borderWidth: 2,
          borderDash: [5, 5],
          pointBackgroundColor: '#D97706',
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
          min: 30,
          max: 100,
          ticks: {
            stepSize: 15,
            display: false,
          },
          grid: {
            color: 'rgba(168, 162, 158, 0.22)',
          },
          angleLines: {
            color: 'rgba(168, 162, 158, 0.25)',
          },
          pointLabels: {
            color: '#44403C',
            font: {
              family: "'Noto Sans TC', sans-serif",
              size: 12,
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
            padding: 18,
            color: '#44403C',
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
        },
      },
    }),
    []
  );

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customText.trim()) return;
    onAddCustomProgress(customText.trim(), customDim);
    setCustomText('');
  };

  return (
    <div className="space-y-6">
      {/* Top RPG Adventurer Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-200/80 bg-gradient-to-br from-[#FFF9ED] via-[#FFFDF9] to-emerald-50/60 p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
              <Shield className="h-3.5 w-3.5" />
              <span>零班級排名保護啟動中・只跟昨天的自己比</span>
            </div>
            <h2 className="text-xl font-extrabold text-stone-800 sm:text-2xl">
              早安，冒險者！今天是「{adventurerTitle}」的微進步之旅
            </h2>
            <p className="text-sm text-stone-600">
              不需要一次成為滿分超人，每勾選一個微任務，你的新手村雷達圖就會溫柔地長大一點點。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-amber-200 bg-white px-4 py-2.5 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                <Flame className="h-4 w-4 text-orange-500" />
                <span>今日累積微成長</span>
              </div>
              <div className="mt-0.5 text-xl font-extrabold text-emerald-700">
                +{totalGrowth} <span className="text-xs font-bold text-stone-500">點</span>
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-white px-4 py-2.5 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                <Award className="h-4 w-4 text-amber-500" />
                <span>等級 Lv.{level}</span>
              </div>
              <div className="mt-1 h-2 w-28 overflow-hidden rounded-full bg-amber-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.round((xp / nextLevelXp) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Micro Tasks + Quick Win Logger */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold text-stone-800">
                  每日微任務打卡
                </h3>
                <p className="text-xs text-stone-500">
                  已完成 {completedCount} / {tasks.length} 項・點擊即可即時更新雷達圖
                </p>
              </div>
              <button
                type="button"
                onClick={onResetDemo}
                className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-500 hover:bg-stone-50 hover:text-stone-700 cursor-pointer"
                title="重置今日任務狀態"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重置範例</span>
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {tasks.map((task) => {
                const dim = DIMENSION_MAP[task.dimension];
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className={`group flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                      task.completed
                        ? 'border-emerald-300 bg-emerald-50/60'
                        : 'border-stone-200/90 bg-[#FFFDF9] hover:border-amber-300 hover:bg-amber-50/40'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {task.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Circle className="h-5 w-5 text-stone-300 group-hover:text-amber-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-sm font-bold ${
                            task.completed
                              ? 'text-emerald-950 line-through decoration-emerald-400/70'
                              : 'text-stone-800'
                          }`}
                        >
                          {task.title}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${dim.bgClass} ${dim.textClass} ${dim.borderClass}`}
                        >
                          {dim.shortLabel} +{task.points}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-stone-500">
                        {task.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Micro-Progress Form */}
          <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-xs sm:p-6">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-stone-800">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span>記下一件「今日小進步」</span>
            </h3>
            <p className="mt-1 text-xs text-stone-500">
              例如：自己訂正完英文小考錯題、沒有因為社團晚回家就放棄睡覺
            </p>

            <form onSubmit={handleSubmitCustom} className="mt-3.5 space-y-3">
              <input
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="輸入今天比昨天多前進的一小步..."
                className="w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-stone-800 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="dim-select"
                    className="text-xs font-bold text-stone-600"
                  >
                    對應能力：
                  </label>
                  <select
                    id="dim-select"
                    value={customDim}
                    onChange={(e) => setCustomDim(e.target.value as RadarDimensionKey)}
                    className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 outline-none focus:border-emerald-400"
                  >
                    {DIMENSIONS.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.label} (+4)
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={!customText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>記錄並升級雷達圖</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right: Radar Chart + Dimension Breakdown + Logs */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-extrabold text-stone-800">
                  <TrendingUp className="h-5 w-5 text-emerald-600" />
                  <span>個人微進步雷達圖</span>
                </h3>
                <p className="text-xs text-stone-500">
                  綠色實線是今天的你，橘色虛線是昨天的自己
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToReport}
                className="rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-200 cursor-pointer"
              >
                匯出給爸媽的溫暖週報 →
              </button>
            </div>

            <div className="mt-3 h-72 w-full sm:h-80">
              <Radar data={radarData} options={radarOptions} />
            </div>

            {/* 5 Dimension Score Cards */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {DIMENSIONS.map((d) => {
                const current = scores[d.key];
                const delta = current - baselineScores[d.key];
                return (
                  <div
                    key={d.key}
                    className={`rounded-2xl border p-2.5 text-center ${d.bgClass} ${d.borderClass}`}
                  >
                    <div className={`text-[11px] font-bold ${d.textClass}`}>
                      {d.shortLabel}
                    </div>
                    <div className="mt-1 text-lg font-extrabold text-stone-800">
                      {current}
                    </div>
                    <div className="text-[11px] font-bold text-emerald-700">
                      {delta > 0 ? `較昨日 +${delta}` : '維持穩定'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Progress Log */}
          <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-xs sm:p-6">
            <h3 className="text-base font-extrabold text-stone-800">
              冒險日誌（你的努力軌跡）
            </h3>
            <div className="mt-3 max-h-56 space-y-2.5 overflow-y-auto pr-1">
              {logs.map((entry) => {
                const dim = DIMENSION_MAP[entry.dimension];
                return (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-stone-100 bg-[#FFFDF9] px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-stone-700 sm:text-sm">
                        {entry.text}
                      </p>
                      <span className="text-[11px] text-stone-400">
                        {entry.timestamp}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${dim.bgClass} ${dim.textClass}`}
                    >
                      {dim.shortLabel} +{entry.points}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
