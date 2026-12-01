import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Heart,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Wind,
} from 'lucide-react';
import { SOCRATIC_PROMPTS, TREEHOLE_PROMPTS } from '../data/initialData';
import { getCompanionReply } from '../services/aiService';
import { ChatMessage, CompanionMode } from '../types/village';

interface AICompanionProps {
  apiKey: string;
  onBoostResilience: (reason: string) => void;
}

const INITIAL_MESSAGES: Record<CompanionMode, ChatMessage> = {
  socratic: {
    id: 'init-socratic',
    role: 'ai',
    mode: 'socratic',
    hintTag: '蘇格拉底引導模式・小光',
    timestamp: '剛剛',
    content:
      '嗨！我是村莊引路人「小光」🧭。國一突然多了好多新名詞和題型，卡關超級正常的！告訴我你正在看哪一科、卡在哪個觀念，我不會直接丟給你冷冰冰的答案，我們一起用比喻一步一步想通它！',
  },
  treehole: {
    id: 'init-treehole',
    role: 'ai',
    mode: 'treehole',
    hintTag: '情緒樹洞守護者・小光',
    timestamp: '剛剛',
    content:
      '歡迎來到溫暖樹洞 🕯️。在這裡不用表現得很堅強，也不用管分數或排名。如果今天小考太多、社團太晚回家好累，或是怕讓爸媽失望，都可以倒在這裡跟小光說。我們也能一起做 2 分鐘深呼吸回血！',
  },
};

export const AICompanion: React.FC<AICompanionProps> = ({
  apiKey,
  onBoostResilience,
}) => {
  const [mode, setMode] = useState<CompanionMode>('socratic');
  const [messagesByMode, setMessagesByMode] = useState<
    Record<CompanionMode, ChatMessage[]>
  >({
    socratic: [INITIAL_MESSAGES.socratic],
    treehole: [INITIAL_MESSAGES.treehole],
  });
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);

  // 2-minute breathing timer state (120 seconds)
  const [breathingActive, setBreathingActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [breathingDone, setBreathingDone] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);

  const currentMessages = messagesByMode[mode];
  const quickPrompts = mode === 'socratic' ? SOCRATIC_PROMPTS : TREEHOLE_PROMPTS;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentMessages, isSending]);

  useEffect(() => {
    if (!breathingActive) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setBreathingActive(false);
          setBreathingDone(true);
          onBoostResilience('完成 2 分鐘樹洞呼吸減壓練習');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [breathingActive, onBoostResilience]);

  // 12-second breathing cycle: 0-4s inhale, 4-6s hold, 6-12s exhale
  const elapsed = 120 - secondsLeft;
  const cycleSec = elapsed % 12;
  const breathPhase =
    !breathingActive && secondsLeft === 120
      ? '準備好就按下開始'
      : cycleSec < 4
        ? '慢慢吸氣… (4秒)'
        : cycleSec < 6
          ? '輕輕停住… (2秒)'
          : '溫柔吐氣… (6秒)';

  const breathScale =
    !breathingActive && secondsLeft === 120
      ? 'scale-95'
      : cycleSec < 4
        ? 'scale-115'
        : cycleSec < 6
          ? 'scale-115'
          : 'scale-90';

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleResetBreathing = () => {
    setBreathingActive(false);
    setSecondsLeft(120);
    setBreathingDone(false);
  };

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || isSending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      mode,
      content: text,
      timestamp: new Date().toLocaleTimeString('zh-TW', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const targetMode = mode;
    setMessagesByMode((prev) => ({
      ...prev,
      [targetMode]: [...prev[targetMode], userMsg],
    }));
    if (!textOverride) setInput('');
    setIsSending(true);

    const reply = await getCompanionReply(
      targetMode,
      text,
      messagesByMode[targetMode],
      apiKey
    );

    const aiMsg: ChatMessage = {
      id: `ai-${Date.now()}`,
      role: 'ai',
      mode: targetMode,
      content: reply.content,
      hintTag: reply.hintTag,
      timestamp: new Date().toLocaleTimeString('zh-TW', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessagesByMode((prev) => ({
      ...prev,
      [targetMode]: [...prev[targetMode], aiMsg],
    }));
    setIsSending(false);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-amber-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:p-5">
        <div>
          <h2 className="text-lg font-extrabold text-stone-800">
            AI 蘇格拉底陪練 & 壓力樹洞
          </h2>
          <p className="text-xs text-stone-500">
            {mode === 'socratic'
              ? '卡關救星：用引導提問幫你真正搞懂觀念，不直接給冷冰冰的答案'
              : '情緒樹洞：接住 55% 高壓疲憊情緒，搭配 2 分鐘呼吸減壓引導'}
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-stone-200 bg-[#FDF8F0] p-1">
          <button
            type="button"
            onClick={() => setMode('socratic')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer sm:text-sm ${
              mode === 'socratic'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Lightbulb className="h-4 w-4" />
            <span>卡關救星模式</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('treehole')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer sm:text-sm ${
              mode === 'treehole'
                ? 'bg-rose-500 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Heart className="h-4 w-4" />
            <span>情緒樹洞模式</span>
          </button>
        </div>
      </div>

      {/* Main Chat + Breathing Guide Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Chat Panel */}
        <div className="flex flex-col overflow-hidden rounded-3xl border border-amber-200/80 bg-white shadow-xs lg:col-span-8">
          {/* Quick Prompt Chips */}
          <div className="border-b border-stone-100 bg-[#FFFDF9] px-4 py-3">
            <div className="text-[11px] font-bold text-stone-500">
              不知道怎麼開口？點一個常見情境試試看：
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {quickPrompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleSend(p)}
                  disabled={isSending}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    mode === 'socratic'
                      ? 'border-teal-200 bg-teal-50/70 text-teal-800 hover:bg-teal-100'
                      : 'border-rose-200 bg-rose-50/70 text-rose-800 hover:bg-rose-100'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5" style={{ maxHeight: '430px', minHeight: '340px' }}>
            {currentMessages.map((msg) => {
              const isAI = msg.role === 'ai';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${
                    isAI ? 'justify-start' : 'justify-end'
                  }`}
                >
                  {isAI && (
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${
                        mode === 'socratic' ? 'bg-teal-600' : 'bg-rose-500'
                      }`}
                    >
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      isAI
                        ? 'border border-stone-200/80 bg-[#FFFDF9] text-stone-800'
                        : 'bg-stone-800 text-amber-50'
                    }`}
                  >
                    {isAI && msg.hintTag && (
                      <div className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-amber-100/80 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                        <Sparkles className="h-3 w-3" />
                        <span>{msg.hintTag}</span>
                      </div>
                    )}
                    <div>{msg.content}</div>
                    <div
                      className={`mt-1.5 text-[10px] ${
                        isAI ? 'text-stone-400' : 'text-stone-300'
                      }`}
                    >
                      {msg.timestamp}
                    </div>
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-400">
                <Bot className="h-4 w-4 animate-bounce" />
                <span>小光正在溫柔思考回應中…</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-stone-100 bg-[#FFFDF9] p-3 sm:p-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === 'socratic'
                  ? '輸入讓你卡關的科目或題目觀念...'
                  : '把今天覺得好累、好焦慮的事告訴樹洞...'
              }
              className="flex-1 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm text-stone-800 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-xs transition disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer sm:text-sm ${
                mode === 'socratic'
                  ? 'bg-teal-600 hover:bg-teal-700'
                  : 'bg-rose-500 hover:bg-rose-600'
              }`}
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">送出</span>
            </button>
          </form>
        </div>

        {/* Side Widget: 2-Minute Breathing Guide */}
        <div className="rounded-3xl border border-rose-200/80 bg-gradient-to-b from-[#FFF8F6] to-[#FFFDF9] p-5 shadow-xs lg:col-span-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <Wind className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-stone-800">
                  2 分鐘呼吸減壓引導
                </h3>
                <p className="text-[11px] text-stone-500">
                  4-2-6 節奏幫大腦關掉考試警報
                </p>
              </div>
            </div>
          </div>

          <div className="my-7 flex flex-col items-center justify-center">
            <div className="relative flex h-44 w-44 items-center justify-center">
              <div
                className={`absolute inset-0 rounded-full bg-gradient-to-br from-rose-200/70 via-amber-100/70 to-teal-100/70 transition-transform duration-1000 ease-in-out ${breathScale}`}
              />
              <div className="relative z-10 flex h-32 w-32 flex-col items-center justify-center rounded-full border border-white/80 bg-white/90 shadow-sm">
                <span className="text-2xl font-extrabold tracking-tight text-stone-800">
                  {formatTimer(secondsLeft)}
                </span>
                <span className="mt-1 px-2 text-center text-xs font-bold text-rose-600">
                  {breathingDone ? '完成減壓！' : breathPhase}
                </span>
              </div>
            </div>
          </div>

          {breathingDone ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center text-xs font-bold text-emerald-800">
              ✨ 已經接住自己 2 分鐘了！「情緒韌性」雷達圖已自動 +3 分！
            </div>
          ) : (
            <p className="text-center text-xs leading-relaxed text-stone-500">
              覺得心慌或書看不進去時，先跟著光圈呼吸 2 分鐘，完成後會幫「情緒韌性」補血！
            </p>
          )}

          <div className="mt-4 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setBreathingActive((prev) => !prev)}
              disabled={secondsLeft === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-600 disabled:opacity-40 cursor-pointer"
            >
              {breathingActive ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span>暫停引導</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>{secondsLeft < 120 ? '繼續呼吸' : '開始 2 分鐘深呼吸'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetBreathing}
              className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-600 hover:bg-stone-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>重置</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
