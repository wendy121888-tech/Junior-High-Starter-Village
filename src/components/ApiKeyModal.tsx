import { X, CheckCircle2, ShieldCheck } from 'lucide-react';

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ApiKeyModal({ isOpen, onClose }: ApiKeyModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-xs">
      <section role="dialog" aria-modal="true" aria-labelledby="local-feedback-title" className="w-full max-w-md rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-6 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <h2 id="local-feedback-title" className="text-base font-extrabold text-stone-800">在地回饋與雙軌對話說明</h2>
          <button type="button" onClick={onClose} aria-label="關閉說明"
            className="cursor-pointer rounded-xl p-1.5 text-stone-500 hover:bg-stone-100">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-[var(--border-soft)] bg-[var(--accent-soft)] p-3.5 text-xs leading-relaxed text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5 font-bold text-[var(--color-accent)]">
            <CheckCircle2 className="h-4 w-4" />
            <span>談心室採雙軌模式</span>
          </div>
          <p className="mt-1">會優先嘗試後端 AI（Gemini）即時回覆；若連線失敗或離線，會自動切換到本機規則陪伴，不中斷對話。</p>
        </div>

        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-[var(--text-muted)]">
          <li>教育資訊、心情分類、安心回饋與週報都在本地完成或有本機備援。</li>
          <li>語音轉寫可能因瀏覽器支援度而不同；不支援時也可以改用文字。</li>
          <li>圖片解析可離線使用範例；需要即時解析時才使用你提供的設定。</li>
          <li>語氣增強與即時對話為實驗模擬，不等同真人或醫療專業。</li>
        </ul>

        <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-stone-600">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400" />
          <span>隱私提醒：請勿輸入真實姓名、地址、電話、學校座號等個人資料。</span>
        </p>
      </section>
    </div>
  );
}
