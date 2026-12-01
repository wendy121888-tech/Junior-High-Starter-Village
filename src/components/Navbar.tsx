import React from 'react';
import {
  Compass,
  HeartHandshake,
  KeyRound,
  MessageCircleHeart,
  Network,
  Sparkles,
} from 'lucide-react';
import { AppTab } from '../types/village';

interface NavbarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  level: number;
  xp: number;
  nextLevelXp: number;
  hasApiKey: boolean;
  onOpenApiModal: () => void;
}

const TABS: {
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'dashboard',
    label: '新手村雷達圖',
    shortLabel: '雷達儀表板',
    icon: Compass,
  },
  {
    id: 'companion',
    label: 'AI 陪練與樹洞',
    shortLabel: '陪練 & 樹洞',
    icon: MessageCircleHeart,
  },
  {
    id: 'report',
    label: 'AI 溫暖週報',
    shortLabel: '溫暖週報',
    icon: HeartHandshake,
  },
  {
    id: 'dynamics',
    label: '系統動力學模型',
    shortLabel: '系統模型',
    icon: Network,
  },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  level,
  xp,
  nextLevelXp,
  hasApiKey,
  onOpenApiModal,
}) => {
  const xpProgress = Math.min(100, Math.round((xp / nextLevelXp) * 100));

  return (
    <header className="sticky top-0 z-30 border-b border-amber-200/70 bg-[#FDF8F0]/92 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm shadow-amber-300/60">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-stone-800 sm:text-lg">
                  國中新手村
                </h1>
                <span className="hidden rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 sm:inline-block">
                  只跟昨天的自己比
                </span>
              </div>
              <p className="text-xs text-stone-500">
                AI 個人微進步雷達圖 × 溫暖週報
              </p>
            </div>
          </div>

          {/* Right controls: Level Pill + AI Mode */}
          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2.5 rounded-2xl border border-amber-200 bg-white px-3 py-1.5 shadow-xs md:flex">
              <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                Lv.{level}
              </span>
              <div className="w-24">
                <div className="flex justify-between text-[10px] font-medium text-stone-500">
                  <span>微進步 EXP</span>
                  <span>{xp}/{nextLevelXp}</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-500"
                    style={{ width: `${xpProgress}%` }}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenApiModal}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                hasApiKey
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-amber-200 bg-white text-stone-700 hover:bg-amber-50'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{hasApiKey ? 'Gemini 即時模式' : '免 Key 演示模式'}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="mt-3 flex gap-1.5 overflow-x-auto pb-1" aria-label="主要功能分頁">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer sm:text-sm ${
                  isActive
                    ? 'bg-stone-800 text-amber-50 shadow-sm'
                    : 'bg-white/75 text-stone-600 hover:bg-amber-100/70 hover:text-stone-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
