import { HeartHandshake } from 'lucide-react';
import type { FC } from 'react';
import type { MicroTask, ProgressLogEntry, RadarScores } from '../types/village';
import type { selectWeeklyActionRecords } from '../services/transitionInsights/actionEvidence';
import { TransitionWeeklyReport } from './TransitionWeeklyReport';

interface WeeklyReportProps {
  scores: RadarScores;
  baselineScores: RadarScores;
  tasks: MicroTask[];
  logs: ProgressLogEntry[];
  actionRecords?: ReturnType<typeof selectWeeklyActionRecords>;
}

// Keep the App prop contract. The local report does not consume unverified records or credentials.
export const WeeklyReport: FC<WeeklyReportProps> = ({ actionRecords }) => (
  <div className="space-y-6">
    <section className="rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-5 shadow-xs sm:p-6">
      <h2 className="flex items-center gap-2 text-xl font-extrabold text-stone-800 sm:text-2xl">
        <HeartHandshake aria-hidden="true" className="size-6 text-[var(--color-primary)]" />
        學生溫暖週報
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-stone-600">
        用一點時間想想最近遇到的事，為自己找一個想試的小步驟。週報在這個頁面整理，只有你確認的支持主題才可複製分享。
      </p>
    </section>
    <TransitionWeeklyReport key={JSON.stringify(actionRecords) ?? "missing"} actionRecords={actionRecords} />
  </div>
);
