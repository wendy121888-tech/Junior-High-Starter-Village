import { X } from 'lucide-react';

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
          <h2 id="local-feedback-title" className="text-base font-extrabold text-stone-800">本地回饋說明</h2>
          <button type="button" onClick={onClose} aria-label="關閉說明"
            className="cursor-pointer rounded-xl p-1.5 text-stone-500 hover:bg-stone-100">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-[var(--text-muted)]">
          <li>教育分析、行動分類、談心回饋與週報都在本機處理。</li>
          <li>語音轉寫可能由瀏覽器的服務處理音訊。你也可以改用文字。</li>
          <li>圖片只供本機預覽，範例摘要來自模擬。</li>
          <li>語氣增強僅供本機開發模擬。外部生成式 AI 目前停用，無須輸入金鑰。</li>
        </ul>
      </section>
    </div>
  );
}
