import React, { useState } from 'react';
import { CheckCircle2, KeyRound, ShieldCheck, X } from 'lucide-react';

interface ApiKeyModalProps {
  isOpen: boolean;
  currentKey: string;
  onSaveKey: (key: string) => void;
  onClose: () => void;
}

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({
  isOpen,
  currentKey,
  onSaveKey,
  onClose,
}) => {
  const [inputKey, setInputKey] = useState(currentKey);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKey(inputKey.trim());
    onClose();
  };

  const handleUseDemo = () => {
    setInputKey('');
    onSaveKey('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-soft)] bg-[var(--bg-card)] p-6 shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--color-accent)]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-stone-800">
                AI 引擎模式設定
              </h2>
              <p className="text-xs text-stone-500">
                談心室由伺服器 AI 即時回覆
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
            aria-label="關閉設定"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-[var(--border-soft)] bg-[var(--accent-soft)] p-3.5 text-xs leading-relaxed text-[var(--color-accent)]">
          <div className="flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="h-4 w-4 text-[var(--color-accent)]" />
            <span>談心室金鑰由伺服器統一管理</span>
          </div>
          <p className="mt-1 text-[var(--text-muted)]">
            談心室已改為呼叫 <code>/api/chat</code> 取得 Gemini 即時回覆，不需要在瀏覽器輸入金鑰。此處的個人金鑰僅用於「視覺辨識情境解析」與「溫暖週報」的即時生成；未輸入時這兩個功能仍會使用內建示範內容。
          </p>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="gemini-key-input"
              className="block text-xs font-bold text-stone-700"
            >
              選填：輸入個人 Gemini API Key（圖片解析與週報）
            </label>
            <input
              id="gemini-key-input"
              type="password"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder="AIzaSy..."
              className="mt-1.5 w-full rounded-xl border border-[var(--border-soft)] bg-white px-3.5 py-2.5 text-sm text-[var(--text-main)] outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15"
            />
            <p className="mt-1.5 flex items-center gap-1 text-[11px] text-stone-500">
              <ShieldCheck className="h-3.5 w-3.5 text-stone-400" />
              僅暫存於您的瀏覽器 localStorage，不會上傳至任何伺服器。
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleUseDemo}
              className="rounded-xl border border-[var(--border-soft)] bg-white px-3.5 py-2 text-xs font-bold text-[var(--text-main)] hover:bg-[var(--bg-page)] cursor-pointer"
            >
              切換回免 Key 演示
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)] cursor-pointer"
            >
              儲存設定
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
