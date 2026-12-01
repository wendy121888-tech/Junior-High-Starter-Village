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
      <div className="w-full max-w-md rounded-3xl border border-amber-200 bg-[#FFFDF9] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-stone-800">
                AI 引擎模式設定
              </h2>
              <p className="text-xs text-stone-500">
                預設已內建完整免 Key 演示模式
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

        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs leading-relaxed text-emerald-900">
          <div className="flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>免 API Key 即可完整體驗</span>
          </div>
          <p className="mt-1 text-emerald-800/90">
            即使不輸入 Gemini API Key，本系統仍內建針對台灣國一情境設計的蘇格拉底陪練、樹洞同理回應與雙視角溫暖週報，方便直接體驗與專題發表！
          </p>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="gemini-key-input"
              className="block text-xs font-bold text-stone-700"
            >
              選填：輸入個人 Gemini API Key（切換即時 AI）
            </label>
            <input
              id="gemini-key-input"
              type="password"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder="AIzaSy..."
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-800 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200"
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
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-600 hover:bg-stone-50 cursor-pointer"
            >
              切換回免 Key 演示
            </button>
            <button
              type="submit"
              className="rounded-xl bg-stone-800 px-4 py-2 text-xs font-bold text-amber-50 hover:bg-stone-900 cursor-pointer"
            >
              儲存設定
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
