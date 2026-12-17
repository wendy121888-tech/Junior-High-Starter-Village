import React, { useEffect, useState } from "react";
import { CHECKLIST_STATUS_KEY as STORAGE_KEY } from "../services/transitionInsights/actionEvidence";

interface TaskItem {
  id: string;
  category: "開學前裝備檢查" | "第一週新手微任務";
  label: string;
  hint: string;
}

const TASKS: TaskItem[] = [
  {
    id: "bag-stationery",
    category: "開學前裝備檢查",
    label: "準備好書包與基本文具",
    hint: "鉛筆、橡皮擦、筆記本放整齊，出門不慌張",
  },
  {
    id: "commute-route",
    category: "開學前裝備檢查",
    label: "熟悉上下學路線與時間",
    hint: "跟著家人走一遍或算好搭車／走路時間",
  },
  {
    id: "sleep-schedule",
    category: "開學前裝備檢查",
    label: "慢慢調整早睡早起作息",
    hint: "讓身體習慣國中作息，白天上課更有精神",
  },
  {
    id: "teachers-names",
    category: "第一週新手微任務",
    label: "認識導師與各科老師",
    hint: "聽清楚上課規則與聯絡方式，有問題勇敢問",
  },
  {
    id: "school-spots",
    category: "第一週新手微任務",
    label: "找到健康中心、學務處與圖書館",
    hint: "知道常用地點在哪裡，遇到狀況不緊張",
  },
  {
    id: "say-hi-classmate",
    category: "第一週新手微任務",
    label: "和一位新同學打招呼聊天",
    hint: "從一句「嗨，你之前念哪裡？」開始就好",
  },
];

const CATEGORIES: Array<TaskItem["category"]> = [
  "開學前裝備檢查",
  "第一週新手微任務",
];

export const StarterChecklist: React.FC<{ controlledIds?: string[]; onCompletionChange?: (id: string, checked: boolean) => void; onStorageUnavailable?: () => void }> = ({ controlledIds, onCompletionChange, onStorageUnavailable }) => {
  const [localIds, setCheckedIds] = useState<string[]>(() => {
    if (controlledIds) return [];
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string")
        : [];
    } catch {
      return [];
    }
  });

  const checkedIds = controlledIds ?? localIds;
  useEffect(() => {
    if (controlledIds) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      onStorageUnavailable?.();
    }
  }, [checkedIds, controlledIds, onStorageUnavailable]);

  const toggleTask = (id: string, checked: boolean) => {
    if (checkedIds.includes(id) === checked) return;
    if (!controlledIds) setCheckedIds(prev => checked
      ? (prev.includes(id) ? prev : [...prev, id])
      : prev.filter(item => item !== id));
    onCompletionChange?.(id, checked);
  };

  const completedCount = controlledIds ? TASKS.filter(task => controlledIds.includes(task.id)).length : checkedIds.length;
  const totalCount = TASKS.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);

  return (
    <section
      aria-label="國一新生微任務清單"
      className="mx-auto my-6 w-full max-w-3xl rounded-2xl border border-[#E5DEC9] bg-[#FAF7F0] p-5 text-[#1F3A2E] shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block rounded-full bg-[#FDECE2] px-3 py-1 text-xs font-semibold text-[#C85A17]">
            新手村微任務
          </span>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-[#1E3F32] sm:text-2xl">
            國一開學準備清單
          </h2>
        </div>
        <div className="rounded-xl bg-[#EAF3EE] px-3.5 py-2 text-right">
          <div className="text-xs text-[#2F5D48]">你的完成進度</div>
          <div className="text-base font-bold text-[#1E3F32]">
            已完成 {completedCount} / {totalCount} 項
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-stone-600">新勾選會記下你確認完成的日期。取消勾選會移除目前有效的週報證據，舊勾選維持原狀。</p>

      {/* 個人進度條（無排名、無比較） */}
      <div className="mt-4">
        <div
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="個人完成進度百分比"
          className="h-3 w-full overflow-hidden rounded-full bg-[#E6EFEA]"
        >
          <div
            className="h-full rounded-full bg-[#2E6F54] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-[#4A5D52]">
          {completedCount === 0 &&
            "不用一次全做完，挑今天最順手的一件開始就好！"}
          {completedCount > 0 &&
            completedCount < totalCount &&
            "步調很棒！照著自己的節奏慢慢往前走就可以囉。"}
          {completedCount === totalCount &&
            "太厲害了！這 6 件事都完成，你已經準備好迎接新手村挑戰了！"}
        </p>
      </div>

      {/* 分類清單 */}
      <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
        {CATEGORIES.map((category) => {
          const items = TASKS.filter((task) => task.category === category);
          const isWarmGroup = category === "開學前裝備檢查";

          return (
            <div
              key={category}
              className="rounded-xl border border-[#EAE3D2] bg-white p-4"
            >
              <h3
                className={`mb-3 text-base font-bold ${
                  isWarmGroup ? "text-[#C85A17]" : "text-[#2E6F54]"
                }`}
              >
                {category}
              </h3>
              <ul className="space-y-2.5">
                {items.map((task) => {
                  const checked = checkedIds.includes(task.id);
                  return (
                    <li key={task.id}>
                      <label
                        className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                          checked
                            ? "border-[#B8D8C8] bg-[#F2F9F5]"
                            : "border-[#EFEAE0] bg-[#FCFBF8] hover:border-[#F2B896] hover:bg-[#FFF9F5]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={event => toggleTask(task.id, event.currentTarget.checked)}
                          className="mt-1 h-5 w-5 shrink-0 accent-[#2E6F54]"
                        />
                        <span className="block">
                          <span
                            className={`block text-sm font-semibold sm:text-base ${
                              checked
                                ? "text-[#3B6E57] line-through"
                                : "text-[#22302A]"
                            }`}
                          >
                            {task.label}
                          </span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-[#5E6E65]">
                            {task.hint}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default StarterChecklist;
