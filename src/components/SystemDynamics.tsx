import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { RESEARCH_INSIGHTS } from '../data/initialData';

type LoopFocus = 'all' | 'R1' | 'R2' | 'B1';

interface LoopDetail {
  id: 'R1' | 'R2' | 'B1';
  badge: string;
  title: string;
  polarity: string;
  toneClasses: string;
  summary: string;
  chain: string[];
  leveragePoint: string;
}

const LOOP_DETAILS: LoopDetail[] = [
  {
    id: 'R1',
    badge: '增強迴路 R1（惡性循環）',
    title: '課業與時間焦慮迴路',
    polarity: '愈努力硬撐 ➔ 愈疲憊挫折',
    toneClasses: 'border-[var(--border-soft)] bg-[var(--accent-soft)] text-[var(--color-accent)]',
    summary:
      '國一新生在「課業學習與時間管理」適應度僅 2.86 / 5 分。面對科目變多變難、小考頻率過高，55% 學生陷入高壓與無奈，只能靠熬夜趕工，隔天精神更差、更容易挫折。',
    chain: [
      '科目變多與考試頻繁',
      '考試焦慮升高',
      '熬夜趕工／死背',
      '睡眠不足與白天分心',
      '學習挫折感放大',
    ],
    leveragePoint:
      '需要「微任務拆解」與「AI 蘇格拉底陪練」，把大魔王拆成每天可完成的小步，阻止熬夜惡性循環。',
  },
  {
    id: 'R2',
    badge: '增強迴路 R2（壓力加乘）',
    title: '期待與比較壓力迴路',
    polarity: '只看分數排名 ➔ 親子衝突與逃避',
    toneClasses: 'border-[var(--border-soft)] bg-[var(--accent-soft)] text-[var(--color-accent)]',
    summary:
      '50.0% 的焦慮來自「害怕辜負家長或老師期待」，45.5% 來自「成績排名不安」。當家裡只看得到考卷分數，家長因擔心而責備或比較，孩子更容易逃避溝通，引發親子衝突。',
    chain: [
      '怕辜負期待 (50.0%)',
      '成績排名不安 (45.5%)',
      '隱藏真實困難不敢說',
      '家長只看到分數下降而責備',
      '親子衝突與壓力倍增',
    ],
    leveragePoint:
      '需要拿掉班級排名，把「看不見的努力」翻譯給家長看，回應 45.5% 學生渴望「鼓勵而非比較與責備」的需求。',
  },
  {
    id: 'B1',
    badge: '調節迴路 B1（系統槓桿解方）',
    title: '微進步雷達 × 溫暖週報支持迴路',
    polarity: '切斷焦慮迴路 ➔ 重建自我效能與親子對話',
    toneClasses: 'border-[var(--border-soft)] bg-[color-mix(in_srgb,var(--color-primary)_8%,white)] text-[var(--color-primary)]',
    summary:
      '透過 RPG「新手村」隱喻，將冷冰冰的班級排名替換為「只與昨天比較的五維度微進步雷達圖」，並以 AI 溫暖週報提供家長 3 句非比較式鼓勵範本，從系統結構上同時煞住 R1 與 R2！',
    chain: [
      '每日微任務 + 樹洞減壓',
      '個人微進步雷達圖可視化',
      'AI 溫暖週報翻譯努力過程',
      '家長改用非比較式鼓勵',
      '焦慮下降・親子信任提升',
    ],
    leveragePoint:
      '系統動力學中最省力的「高槓桿點」：改變資訊回饋流（從排名分數 ➔ 自我微進步＋溫暖翻譯）。',
  },
];

export const SystemDynamics: React.FC = () => {
  const [interventionActive, setInterventionActive] = useState(true);
  const [focusLoop, setFocusLoop] = useState<LoopFocus>('B1');

  const activeLoopDetail =
    LOOP_DETAILS.find((l) => l.id === focusLoop) ?? LOOP_DETAILS[2];

  const isHighlighted = (loopId: 'R1' | 'R2' | 'B1') => {
    if (focusLoop === 'all') return true;
    return focusLoop === loopId;
  };

  return (
    <div className="space-y-6">
      {/* Research Insights Strip */}
      <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--color-accent)]">
              <BarChart3 className="h-3.5 w-3.5" />
              <span>國一新生問卷調查實證數據</span>
            </div>
            <h2 className="mt-2 text-xl font-extrabold text-stone-800">
              設計思考與系統動力學模型（專題發表展示區）
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-stone-500">
            點擊下方迴路卡片或切換「新手村系統介入」，向評審展示本產品如何切斷「考試焦慮 ➔ 熬夜 ➔ 挫折 ➔ 親子衝突」惡性循環。
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {RESEARCH_INSIGHTS.map((item) => {
            const toneStyles: Record<string, string> = {
              amber: 'border-[var(--border-soft)] bg-[var(--accent-soft)] text-[var(--color-accent)]',
              rose: 'border-[var(--border-soft)] bg-[var(--accent-soft)] text-[var(--color-accent)]',
              indigo: 'border-[var(--border-soft)] bg-[var(--bg-card)] text-[var(--text-main)]',
              emerald: 'border-[var(--border-soft)] bg-[color-mix(in_srgb,var(--color-primary)_8%,white)] text-[var(--color-primary)]',
            };
            return (
              <div
                key={item.label}
                className={`rounded-2xl border p-4 ${toneStyles[item.tone]}`}
              >
                <div className="text-2xl font-extrabold tracking-tight">
                  {item.stat}
                </div>
                <div className="mt-1 text-xs font-extrabold">{item.label}</div>
                <p className="mt-1.5 text-[11px] leading-relaxed opacity-85">
                  {item.detail}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Causal Loop Diagram + Loop Detail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Interactive Diagram */}
        <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-5 shadow-xs sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-stone-800 sm:text-lg">
                互動因果迴路圖（Causal Loop Diagram）
              </h3>
              <p className="text-xs text-stone-500">
                點擊右側按鈕切換系統狀態，觀察調節迴路 B1 如何煞住惡性循環
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setInterventionActive((prev) => {
                  const next = !prev;
                  setFocusLoop(next ? 'B1' : 'R1');
                  return next;
                });
              }}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold shadow-xs transition cursor-pointer ${
                interventionActive
                  ? 'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]'
                  : 'border border-[var(--border-soft)] bg-white text-[var(--text-main)] hover:bg-[var(--accent-soft)]'
              }`}
            >
              {interventionActive ? (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>新手村 B1 已介入（點擊看未介入現況）</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4" />
                  <span>未介入現況 R1+R2（點擊開啟解方）</span>
                </>
              )}
            </button>
          </div>

          {/* Loop Selector Pills */}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFocusLoop('R1')}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                focusLoop === 'R1'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                  : 'border-[var(--border-soft)] bg-white text-[var(--text-main)] hover:bg-[var(--bg-page)]'
              }`}
            >
              R1 課業與時間焦慮
            </button>
            <button
              type="button"
              onClick={() => setFocusLoop('R2')}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                focusLoop === 'R2'
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                  : 'border-[var(--border-soft)] bg-white text-[var(--text-main)] hover:bg-[var(--accent-soft)]'
              }`}
            >
              R2 期待與比較壓力
            </button>
            <button
              type="button"
              onClick={() => {
                setInterventionActive(true);
                setFocusLoop('B1');
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                focusLoop === 'B1'
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white'
                  : 'border-[var(--border-soft)] bg-white text-[var(--text-main)] hover:bg-[color-mix(in_srgb,var(--color-primary)_8%,white)]'
              }`}
            >
              B1 微進步 × 溫暖週報（槓桿解）
            </button>
          </div>

          {/* SVG Diagram */}
          <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-3">
            <svg
              viewBox="0 0 680 390"
              className="h-auto w-full select-none"
              role="img"
              aria-label="國中新生系統動力學因果迴路圖"
            >
              <defs>
                <marker
                  id="arrow-amber"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0,0 L0,6 L7,3 z" fill="#D97736" />
                </marker>
                <marker
                  id="arrow-rose"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0,0 L0,6 L7,3 z" fill="#E11D48" />
                </marker>
                <marker
                  id="arrow-emerald"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0,0 L0,6 L7,3 z" fill="#2E6F5E" />
                </marker>
              </defs>

              {/* R1 Arrows (Left Loop: Exam Anxiety -> Stay Up Late -> Fatigue/Frustration -> Exam Anxiety) */}
              <g
                opacity={isHighlighted('R1') ? 1 : 0.25}
                className="transition-opacity duration-300"
              >
                <path
                  d="M 185 88 Q 90 120 95 200"
                  fill="none"
                  stroke="#D97736"
                  strokeWidth="2.5"
                  markerEnd="url(#arrow-amber)"
                />
                <path
                  d="M 115 245 Q 150 325 260 315"
                  fill="none"
                  stroke="#D97736"
                  strokeWidth="2.5"
                  markerEnd="url(#arrow-amber)"
                />
                <path
                  d="M 305 278 Q 275 180 250 108"
                  fill="none"
                  stroke="#D97736"
                  strokeWidth="2.5"
                  markerEnd="url(#arrow-amber)"
                />
                <circle
                  cx="178"
                  cy="208"
                  r="24"
                  fill="#FEF3C7"
                  stroke="#D97736"
                  strokeWidth="2"
                />
                <text
                  x="178"
                  y="206"
                  textAnchor="middle"
                  className="fill-amber-900 text-xs font-extrabold"
                >
                  R1
                </text>
                <text
                  x="178"
                  y="221"
                  textAnchor="middle"
                  className="fill-amber-800 text-[9px] font-bold"
                >
                  增強
                </text>
              </g>

              {/* R2 Arrows (Right Loop: Expectations/Ranking -> Conflict -> Anxiety) */}
              <g
                opacity={isHighlighted('R2') ? 1 : 0.25}
                className="transition-opacity duration-300"
              >
                <path
                  d="M 320 75 Q 430 45 535 100"
                  fill="none"
                  stroke="#E11D48"
                  strokeWidth="2.5"
                  markerEnd="url(#arrow-rose)"
                />
                <path
                  d="M 575 152 Q 615 230 555 292"
                  fill="none"
                  stroke="#E11D48"
                  strokeWidth="2.5"
                  markerEnd="url(#arrow-rose)"
                />
                <path
                  d="M 465 315 Q 390 325 365 315"
                  fill="none"
                  stroke="#E11D48"
                  strokeWidth="2.5"
                  markerEnd="url(#arrow-rose)"
                />
                <circle
                  cx="465"
                  cy="192"
                  r="24"
                  fill="#FFE4E6"
                  stroke="#E11D48"
                  strokeWidth="2"
                />
                <text
                  x="465"
                  y="190"
                  textAnchor="middle"
                  className="fill-rose-900 text-xs font-extrabold"
                >
                  R2
                </text>
                <text
                  x="465"
                  y="205"
                  textAnchor="middle"
                  className="fill-rose-800 text-[9px] font-bold"
                >
                  增強
                </text>
              </g>

              {/* B1 Intervention Loop (Center Bridge cutting across!) */}
              {interventionActive && (
                <g
                  opacity={isHighlighted('B1') ? 1 : 0.3}
                  className="transition-opacity duration-300"
                >
                  {/* B1 suppresses Exam Anxiety & Parent Conflict */}
                  <path
                    d="M 335 182 Q 305 135 280 105"
                    fill="none"
                    stroke="#2E6F5E"
                    strokeWidth="3"
                    strokeDasharray="6 4"
                    markerEnd="url(#arrow-emerald)"
                  />
                  <path
                    d="M 408 212 Q 485 240 505 282"
                    fill="none"
                    stroke="#2E6F5E"
                    strokeWidth="3"
                    strokeDasharray="6 4"
                    markerEnd="url(#arrow-emerald)"
                  />
                  <rect
                    x="275"
                    y="150"
                    width="34"
                    height="18"
                    rx="9"
                    fill="#D1FAE5"
                  />
                  <text
                    x="292"
                    y="162"
                    textAnchor="middle"
                    className="fill-emerald-800 text-[10px] font-extrabold"
                  >
                    − 降壓
                  </text>
                  <rect
                    x="435"
                    y="232"
                    width="42"
                    height="18"
                    rx="9"
                    fill="#D1FAE5"
                  />
                  <text
                    x="456"
                    y="244"
                    textAnchor="middle"
                    className="fill-emerald-800 text-[10px] font-extrabold"
                  >
                    − 緩解
                  </text>
                </g>
              )}

              {/* Nodes */}
              {/* Node 1: 考試與課業焦慮 */}
              <g
                onClick={() => setFocusLoop('R1')}
                className="cursor-pointer"
              >
                <rect
                  x="175"
                  y="52"
                  width="150"
                  height="52"
                  rx="16"
                  fill="#FFFBEB"
                  stroke="#D97736"
                  strokeWidth="2"
                />
                <text
                  x="250"
                  y="75"
                  textAnchor="middle"
                  className="fill-stone-800 text-xs font-extrabold"
                >
                  考試與課業焦慮
                </text>
                <text
                  x="250"
                  y="93"
                  textAnchor="middle"
                  className="fill-amber-700 text-[10px] font-semibold"
                >
                  適應度 2.86/5・55%高壓
                </text>
              </g>

              {/* Node 2: 熬夜趕工 */}
              <g
                onClick={() => setFocusLoop('R1')}
                className="cursor-pointer"
              >
                <rect
                  x="32"
                  y="202"
                  width="126"
                  height="46"
                  rx="14"
                  fill="#FFFBEB"
                  stroke="#D97736"
                  strokeWidth="2"
                />
                <text
                  x="95"
                  y="223"
                  textAnchor="middle"
                  className="fill-stone-800 text-xs font-extrabold"
                >
                  熬夜硬撐趕工
                </text>
                <text
                  x="95"
                  y="239"
                  textAnchor="middle"
                  className="fill-stone-500 text-[10px]"
                >
                  時間管理失衡
                </text>
              </g>

              {/* Node 3: 挫折與自信下降 */}
              <g
                onClick={() => setFocusLoop('R1')}
                className="cursor-pointer"
              >
                <rect
                  x="252"
                  y="286"
                  width="136"
                  height="48"
                  rx="14"
                  fill="#FFF1F2"
                  stroke="#E11D48"
                  strokeWidth="2"
                />
                <text
                  x="320"
                  y="308"
                  textAnchor="middle"
                  className="fill-stone-800 text-xs font-extrabold"
                >
                  挫折感與自我懷疑
                </text>
                <text
                  x="320"
                  y="324"
                  textAnchor="middle"
                  className="fill-rose-700 text-[10px]"
                >
                  越累越考不好
                </text>
              </g>

              {/* Node 4: 期待與排名不安 */}
              <g
                onClick={() => setFocusLoop('R2')}
                className="cursor-pointer"
              >
                <rect
                  x="495"
                  y="102"
                  width="156"
                  height="50"
                  rx="15"
                  fill="#FFF1F2"
                  stroke="#E11D48"
                  strokeWidth="2"
                />
                <text
                  x="573"
                  y="124"
                  textAnchor="middle"
                  className="fill-stone-800 text-xs font-extrabold"
                >
                  期待與排名不安
                </text>
                <text
                  x="573"
                  y="141"
                  textAnchor="middle"
                  className="fill-rose-700 text-[10px] font-semibold"
                >
                  50%怕失望・45.5%怕排名
                </text>
              </g>

              {/* Node 5: 親子衝突 */}
              <g
                onClick={() => setFocusLoop('R2')}
                className="cursor-pointer"
              >
                <rect
                  x="468"
                  y="286"
                  width="152"
                  height="48"
                  rx="14"
                  fill="#FFF1F2"
                  stroke="#E11D48"
                  strokeWidth="2"
                />
                <text
                  x="544"
                  y="308"
                  textAnchor="middle"
                  className="fill-stone-800 text-xs font-extrabold"
                >
                  親子只談分數衝突
                </text>
                <text
                  x="544"
                  y="324"
                  textAnchor="middle"
                  className="fill-rose-700 text-[10px]"
                >
                  45.5% 渴望鼓勵而非責備
                </text>
              </g>

              {/* Center B1 Intervention Node */}
              {interventionActive && (
                <g
                  onClick={() => setFocusLoop('B1')}
                  className="cursor-pointer"
                >
                  <rect
                    x="255"
                    y="175"
                    width="180"
                    height="60"
                    rx="18"
                    fill="#ECFDF5"
                    stroke="#2E6F5E"
                    strokeWidth="2.5"
                  />
                  <text
                    x="345"
                    y="200"
                    textAnchor="middle"
                    className="fill-emerald-950 text-xs font-extrabold"
                  >
                    B1 微進步雷達 × 溫暖週報
                  </text>
                  <text
                    x="345"
                    y="219"
                    textAnchor="middle"
                    className="fill-emerald-700 text-[10px] font-bold"
                  >
                    與昨天比 + 非比較式鼓勵
                  </text>
                </g>
              )}
            </svg>
          </div>
        </div>

        {/* Right: Detailed Loop Card & Presenter Explanation */}
        <div className="space-y-4 lg:col-span-5">
          <div
            className={`rounded-3xl border p-5 shadow-xs sm:p-6 ${activeLoopDetail.toneClasses}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-white/85 px-3 py-1 text-xs font-extrabold">
                {activeLoopDetail.badge}
              </span>
              <span className="text-xs font-bold opacity-80">
                {activeLoopDetail.polarity}
              </span>
            </div>

            <h3 className="mt-3 text-lg font-extrabold">
              {activeLoopDetail.title}
            </h3>

            <p className="mt-2 text-xs leading-relaxed opacity-90 sm:text-sm">
              {activeLoopDetail.summary}
            </p>

            {/* Causal Chain Flow */}
            <div className="mt-4 rounded-2xl bg-white/80 p-4">
              <div className="text-xs font-extrabold text-stone-700">
                因果傳導路徑：
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {activeLoopDetail.chain.map((step, index) => (
                  <React.Fragment key={step}>
                    <span className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold text-stone-700">
                      {step}
                    </span>
                    {index < activeLoopDetail.chain.length - 1 && (
                      <ArrowRight className="h-3.5 w-3.5 text-stone-400" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-2xl bg-white/70 p-3.5 text-xs leading-relaxed font-semibold">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{activeLoopDetail.leveragePoint}</span>
            </div>
          </div>

          {/* Judge / Demo Quick Talking Points */}
          <div className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-5 shadow-xs">
            <h4 className="flex items-center gap-2 text-sm font-extrabold text-stone-800">
              <RefreshCcw className="h-4 w-4 text-emerald-600" />
              <span>為什麼這個設計能真正改變現況？</span>
            </h4>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-stone-600">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-stone-800">改變評量參考點：</strong>
                  拿掉造成 45.5% 不安的「班級排名」，改為只和「昨日的自己」比較的五維度雷達圖。
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-stone-800">即時情緒與課業緩衝：</strong>
                  AI 蘇格拉底與 2 分鐘樹洞呼吸引導，在學生深夜卡關想放棄前先接住他們。
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-stone-800">重塑親子對話品質：</strong>
                  溫暖週報把零碎的努力過程翻譯給家長，並直接給出 3 句「非比較式鼓勵」範本。
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
