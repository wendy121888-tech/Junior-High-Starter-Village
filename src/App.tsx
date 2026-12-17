import { GrowthNavigation } from './components/GrowthNavigation'
import { GrowthDraftNotice, navigateTab, resolveDraft, type Workspace } from './components/GrowthDraftNotice'
import type { CalendarEvent } from './types/dailyGrowth'
import { CalendarDaySummary } from './components/CalendarDaySummary'
import { GrowthCalendar } from './components/GrowthCalendar'
import { LiveDateTime } from './components/LiveDateTime'
import { useGrowthStore } from './hooks/useGrowthStore'
import { GrowthStorageNotice } from './components/GrowthStorageNotice'
import { TransitionWeeklyReport } from './components/TransitionWeeklyReport'
import { changeEvent, breathingId, createEmptyGrowthStore, projectGrowth, recordProgress, recordTask } from './services/dailyGrowth'
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AICompanion } from './components/AICompanion';
import { ApiKeyModal } from './components/ApiKeyModal';
import { Navbar } from './components/Navbar';
import StarterChecklist from './components/StarterChecklist';
import { StudentDashboard } from './components/StudentDashboard';
import { WeeklyReport } from './components/WeeklyReport';
import { isStoredProgressLog, isStoredTask, restoreProgressRows } from './services/transitionInsights/progressStorage';
import {
  CHECKLIST_EVIDENCE_KEY, CHECKLIST_STATUS_KEY, isCompletedActionDate, readChecklistEvidence,
  selectWeeklyActionRecords, updateChecklistEvidence,
} from './services/transitionInsights/actionEvidence';
import {
  INITIAL_MICRO_TASKS,
  INITIAL_PROGRESS_LOGS,
  YESTERDAY_BASELINE_SCORES,
} from './data/initialData';
import {
  AppTab,
  MicroTask,
  ProgressLogEntry,
  RadarDimensionKey,
  RadarScores,
} from './types/village';

const STORAGE_TASKS_KEY = 'jh_village_tasks_v1';
const STORAGE_LOGS_KEY = 'jh_village_logs_v1';

function LegacyApp() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const reportStorageUnavailable = useCallback(() => setStorageUnavailable(true), []);

  const [tasks, setTasks] = useState<MicroTask[]>(() => {
    try {
      return restoreProgressRows(localStorage.getItem(STORAGE_TASKS_KEY), INITIAL_MICRO_TASKS, isStoredTask);
    } catch {
      return INITIAL_MICRO_TASKS;
    }
  });

  const [logs, setLogs] = useState<ProgressLogEntry[]>(() => {
    try {
      return restoreProgressRows(localStorage.getItem(STORAGE_LOGS_KEY), INITIAL_PROGRESS_LOGS, isStoredProgressLog);
    } catch {
      return INITIAL_PROGRESS_LOGS;
    }
  });

  const [checklistEvidence, setChecklistEvidence] = useState(() => {
    try {
      return readChecklistEvidence(localStorage.getItem(CHECKLIST_EVIDENCE_KEY), localStorage.getItem(CHECKLIST_STATUS_KEY));
    } catch {
      return [];
    }
  });
  const persist = useCallback((key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      reportStorageUnavailable();
    }
  }, [reportStorageUnavailable]);

  useEffect(() => {
    persist(CHECKLIST_EVIDENCE_KEY, JSON.stringify(checklistEvidence));
  }, [checklistEvidence, persist]);

  const handleChecklistCompletion = useCallback((id: string, checked: boolean) => {
    const confirmedAt = new Date();
    setChecklistEvidence(previous => updateChecklistEvidence(previous, id, checked, confirmedAt));
  }, []);

  useEffect(() => {
    persist(STORAGE_TASKS_KEY, JSON.stringify(tasks));
  }, [tasks, persist]);

  useEffect(() => {
    persist(STORAGE_LOGS_KEY, JSON.stringify(logs));
  }, [logs, persist]);

  // Compute live radar scores deterministically from baseline + completed tasks + non-task logs
  const scores: RadarScores = useMemo(() => {
    const result: RadarScores = { ...YESTERDAY_BASELINE_SCORES };

    tasks.forEach((t) => {
      if (t.completed) {
        result[t.dimension] = Math.min(100, result[t.dimension] + t.points);
      }
    });

    logs.forEach((l) => {
      if (l.source !== 'task') {
        result[l.dimension] = Math.min(100, result[l.dimension] + l.points);
      }
    });

    return result;
  }, [tasks, logs]);

  // RPG Level & XP calculation
  const { level, xp, nextLevelXp } = useMemo(() => {
    const taskXp = tasks
      .filter((t) => t.completed)
      .reduce((sum, t) => sum + t.xp, 0);
    const customXp = logs.filter((l) => l.source !== 'task').length * 25;
    const totalXp = 120 + taskXp + customXp;
    const lvl = Math.floor(totalXp / 100) + 1;
    const remainder = totalXp % 100;
    return { level: lvl, xp: remainder, nextLevelXp: 100 };
  }, [tasks, logs]);

  const handleToggleTask = useCallback((taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextCompleted = !t.completed;

        if (nextCompleted) {
          const entry: ProgressLogEntry = {
            id: `log-task-${taskId}-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString('zh-TW', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            text: `完成微任務：${t.title}`,
            dimension: t.dimension,
            points: t.points,
            source: 'task',
          };
          setLogs((prevLogs) => [entry, ...prevLogs]);
        }
        return { ...t, completed: nextCompleted };
      })
    );
  }, []);

  const handleAddCustomProgress = useCallback(
    (text: string, dimension: RadarDimensionKey, points = 4, occurredOn?: string) => {
      if (occurredOn !== undefined && !isCompletedActionDate(occurredOn)) return;
      const entry: ProgressLogEntry = {
        id: `log-custom-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        text,
        dimension,
        points,
        source: 'custom',
        ...(occurredOn ? { occurredOn, evidenceOrigin: 'student_self_report' as const } : {}),
      };
      setLogs((prev) => [entry, ...prev]);
    },
    []
  );

  const handleBoostResilience = useCallback((reason: string) => {
    const entry: ProgressLogEntry = {
      id: `log-ai-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('zh-TW', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      text: reason,
      dimension: 'resilience',
      points: 3,
      source: 'ai',
    };
    setLogs((prev) => [entry, ...prev]);
  }, []);

  const handleResetDemo = useCallback(() => {
    setTasks(INITIAL_MICRO_TASKS);
    setLogs(INITIAL_PROGRESS_LOGS);
    setChecklistEvidence([]);
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--text-main)] focus:shadow-md"
      >
        跳到主要內容
      </a>
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        level={level}
        xp={xp}
        nextLevelXp={nextLevelXp}
        onOpenApiModal={() => setIsApiModalOpen(true)}
      />

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {storageUnavailable && (
          <p role="status" className="mb-4 rounded-xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-3 text-sm">
            瀏覽器未能儲存部分變更。你仍可使用本頁功能，重新整理或關閉後可能遺失這次的變更。
          </p>
        )}
        {activeTab === 'dashboard' && (
          <StudentDashboard
            scores={scores}
            baselineScores={YESTERDAY_BASELINE_SCORES}
            tasks={tasks}
            logs={logs}
            level={level}
            xp={xp}
            nextLevelXp={nextLevelXp}
            onToggleTask={handleToggleTask}
            onAddCustomProgress={handleAddCustomProgress}
            onResetDemo={handleResetDemo}
            onGoToReport={() => setActiveTab('report')}
          />
        )}

        {activeTab === 'companion' && (
          <AICompanion
            onBoostResilience={handleBoostResilience}
          />
        )}

        {activeTab === 'report' && (
          <WeeklyReport
            actionRecords={selectWeeklyActionRecords(logs, checklistEvidence)}
            scores={scores}
            baselineScores={YESTERDAY_BASELINE_SCORES}
            tasks={tasks}
            logs={logs}
          />
        )}

        <StarterChecklist onCompletionChange={handleChecklistCompletion} onStorageUnavailable={reportStorageUnavailable} />
      </main>

      <footer className="border-t border-[var(--border-soft)] bg-[var(--bg-card)] py-4 text-center text-xs leading-relaxed text-[var(--text-muted)]">
        國中新手村：個人微進步雷達圖 × 溫暖週報 ・ 陪你用「看見努力」取代分數焦慮
      </footer>

      <ApiKeyModal
        isOpen={isApiModalOpen}
        onClose={() => setIsApiModalOpen(false)}
      />
    </div>
  );
}

export default App;

// Only the explicit loopback dev sandbox mounts the V2 tree. Production always mounts V1.
export function App() {
  if (import.meta.env.DEV && import.meta.env.VITE_GROWTH_SANDBOX === '1' &&
      location.origin === 'http://127.0.0.1:5273') return <GrowthPreview />
  return <LegacyApp />
}

function GrowthPreview() {
  const growth = useGrowthStore()
  const { controller, state } = growth
  const [workspace, setWorkspace] = useState<Workspace>({ tab: 'dashboard' })
  const { tab, draft, destination } = workspace
  const navigate = (next: AppTab) => setWorkspace(current => navigateTab(current, next))
  const [submission, setSubmission] = useState<{ from?: string; target: string; item: CalendarEvent | null }>()
  const [move, setMove] = useState<{ from: string; target: string; title: string }>()
  const [jump, setJump] = useState(0)
  const editing = !!draft
  useEffect(() => {
    if (!editing) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [editing])

  // A controller edit can be accepted but still await storage verification.
  useEffect(() => {
    if (!submission) return
    if (state.pending) {
      document.getElementById('storage-notice')?.focus()
      return
    }
    if (state.status !== 'ready' || !state.confirmed) return
    const { from, target, item } = submission
    setSubmission(undefined)
    if (item && !state.confirmed.days[target]?.events.some(e =>
      e.id === item.id && JSON.stringify(e) === JSON.stringify(item))) return
    setWorkspace(current => ({ tab: current.tab }))
    const moved = !!item && !!from && target !== from
    if (moved) setMove({ from, target, title: item.title })
    requestAnimationFrame(() => document.getElementById(moved ? 'go-event' : 'add-event')?.focus())
  }, [submission, state.pending, state.status, state.confirmed])
  const date = state.selectedDate
  const future = date > state.todayDate
  const saved = useMemo(() => state.confirmed ?? createEmptyGrowthStore(), [state.confirmed])
  const store = state.pending ?? saved
  const view = projectGrowth(store, date, INITIAL_MICRO_TASKS, new Date())
  const breathe = useCallback(() => {
    const task = INITIAL_MICRO_TASKS.find(t => t.id === breathingId)
    if (task) controller.edit((current, today) => recordTask(current, today, today, task, true, true))
  }, [controller])
  return <main className="mx-auto max-w-6xl space-y-4 rounded-3xl bg-[#F6F4EA] p-2 text-[#34483E] sm:p-5 [&_:focus-visible]:outline-3 [&_:focus-visible]:outline-offset-2 motion-reduce:[&_*]:transition-none motion-reduce:[&_*]:animate-none">
    {state.status !== 'ready' && <GrowthStorageNotice {...growth} eventDraft={!!submission && editing}
      onDiscard={() => {
        setSubmission(undefined)
        requestAnimationFrame(() => document.getElementById('event-title')?.focus())
      }}/>}
    {(state.status === 'ready' || (state.pending && !state.preview)) &&
      <fieldset disabled={state.status !== 'ready'} className="min-w-0 space-y-4">
        <GrowthNavigation tab={tab} select={navigate}/>
        {destination && <GrowthDraftNotice choose={choice => {
          setWorkspace(resolveDraft(workspace, choice))
          requestAnimationFrame(() => document.querySelector<HTMLElement>(
            choice === 'continue' ? '#event-title' : 'nav [aria-current=page]')?.focus())
        }}/>}
        {tab !== 'dashboard' && draft && <button className="rounded-xl bg-orange-100 p-3 font-bold" onClick={()=>navigate('dashboard')}>返回行程草稿</button>}
        {tab === 'dashboard' && <>
          <LiveDateTime today={state.todayDate} />
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)]">
            <GrowthCalendar key={jump} store={saved} today={state.todayDate} selected={date} onSelect={controller.select} />
            <div className="min-w-0 space-y-3">
              <div role="status" className="empty:hidden">
                {move && <div className="rounded-2xl bg-emerald-100 p-3 [overflow-wrap:anywhere]">
                  <p>「{move.title}」已改期 · {move.from} → {move.target}</p>
                  <button id="go-event" className="py-2 font-bold underline" onClick={() => {
                    controller.select(move.target)
                    setJump(n => n + 1)
                    setMove(undefined)
                    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-date][aria-pressed=true]')?.focus())
                  }}>前往新日期</button>
                </div>}
              </div>
              <CalendarDaySummary date={date} today={state.todayDate} store={saved} draft={draft}
                pending={!!submission && !!state.pending}
                setDraft={next => {
                  setMove(undefined)
                  setWorkspace({ tab, draft: next })
                }}
                commit={(source, target, item) => {
                  if (controller.get().status !== 'ready') return false
                  controller.tick()
                  const current = controller.get()
                  try {
                    const candidate = changeEvent(current.confirmed ?? saved, current.todayDate, source, target, item)
                    if (!controller.edit(() => candidate)) return false
                  } catch { return false }
                  setMove(undefined)
                  setSubmission({ from: source.original && source.date, target, item })
                  return true
                }} />
            </div>
          </div>
          <fieldset hidden={future} disabled={future} className="min-w-0">
          <StudentDashboard growthDate={date} tasks={view.tasks} logs={view.logs}
            onGoToReport={() => navigate('report')}
            onToggleTask={id => {
              const task = view.tasks.find(t => t.id === id)
              if (!future && task) controller.edit((current, today) => recordTask(current, today, date, task, !task.completed))
            }}
            onAddCustomProgress={(text, dimension, _points, occurredOn) => {
              if (future) return
              controller.edit((current, today) => recordProgress(current, today, occurredOn ?? date,
                crypto.randomUUID(), text, dimension))
            }} />
          </fieldset>
          {store.legacy && <details className="rounded-xl bg-white p-3">
            <summary>舊版成果（未註明日期） · 舊版 XP {store.legacy.xp ?? '未知'}</summary>
            <ul>{view.archive.map((text, index) => <li key={index}>{text}</li>)}</ul>
          </details>}
        </>}
        {tab === 'companion' && <AICompanion growthPreview onBoostResilience={breathe} />}
        {tab === 'report' && <TransitionWeeklyReport key={JSON.stringify(view.weekly)} actionRecords={view.weekly} />}
        {state.status === 'ready' && <GrowthStorageNotice {...growth} editing={editing} />}
      </fieldset>}
  </main>
}
