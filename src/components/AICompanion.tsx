import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Bot,
  Check,
  Heart,
  Lightbulb,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  UserRound,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { MENTOR_LIST, MENTORS, DEFAULT_MENTOR_ID, MentorId } from '../data/mentors';
import { SOCRATIC_PROMPTS, TREEHOLE_PROMPTS } from '../data/initialData';
import { getCompanionReply } from '../services/aiService';
import { ChatMessage, CompanionMode } from '../types/village';
import MentorAvatar, { MentorAnimationState, MentorEmotion } from './MentorAvatar';
import MentorSchoolScene from './MentorSchoolScene';

interface AICompanionProps {
  apiKey: string;
  onBoostResilience: (reason: string) => void;
}

type VoiceState = 'idle' | 'listening' | 'speaking';

export const AICompanion: React.FC<AICompanionProps> = ({
  apiKey,
  onBoostResilience,
}) => {
  const [mode, setMode] = useState<CompanionMode>('socratic');
  const [mentorId, setMentorId] = useState<MentorId>(DEFAULT_MENTOR_ID);
  const [isMentorPickerOpen, setIsMentorPickerOpen] = useState(false);
  const [messagesByMode, setMessagesByMode] = useState<
    Record<CompanionMode, ChatMessage[]>
  >({ socratic: [], treehole: [] });
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [avatarEmotion, setAvatarEmotion] = useState<MentorEmotion>('encourage');
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [callSeconds, setCallSeconds] = useState(0);

  const [breathingActive, setBreathingActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [breathingDone, setBreathingDone] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const mentorIdRef = useRef(mentorId);
  const fallbackTimerRef = useRef<number | null>(null);
  const speechStartTimerRef = useRef<number | null>(null);
  const speechRequestRef = useRef(0);
  const visualFallbackRequestRef = useRef<number | null>(null);

  const mentor = MENTORS[mentorId];
  const currentMessages = messagesByMode[mode];
  const lastAiMessage = [...currentMessages].reverse().find((message) => message.role === 'ai');
  const quickPrompts = mode === 'socratic' ? SOCRATIC_PROMPTS : TREEHOLE_PROMPTS;
  const speechRecognitionSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const speechSynthesisSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  mentorIdRef.current = mentorId;

  const clearSpeechTimers = () => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (speechStartTimerRef.current !== null) {
      window.clearTimeout(speechStartTimerRef.current);
      speechStartTimerRef.current = null;
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentMessages, isSending]);

  useEffect(() => {
    const timer = window.setInterval(() => setCallSeconds((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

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

  useEffect(
    () => () => {
      recognitionRef.current?.stop();
      speechRequestRef.current += 1;
      clearSpeechTimers();
      window.speechSynthesis?.cancel();
    },
    []
  );

  const callTime = `${String(Math.floor(callSeconds / 60)).padStart(2, '0')}:${String(
    callSeconds % 60
  ).padStart(2, '0')}`;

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
      : cycleSec < 6
        ? 'scale-115'
        : 'scale-90';

  const formatTimer = (sec: number) => {
    const minutes = Math.floor(sec / 60);
    const remainder = sec % 60;
    return `${minutes}:${remainder.toString().padStart(2, '0')}`;
  };

  const stopSpeaking = () => {
    speechRequestRef.current += 1;
    visualFallbackRequestRef.current = null;
    clearSpeechTimers();
    window.speechSynthesis?.cancel();
    setVoiceState((current) => (current === 'speaking' ? 'idle' : current));
  };

  const speakText = (
    text: string,
    speakerId = mentorId,
    emotion: MentorEmotion = 'encourage'
  ) => {
    stopSpeaking();
    const speaker = MENTORS[speakerId];
    const requestId = speechRequestRef.current;
    const cleanText = text
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
    setAvatarEmotion(emotion);
    setVoiceNotice('');

    if (!cleanText) return;

    const startVisualFallback = () => {
      if (speechRequestRef.current !== requestId) return;
      clearSpeechTimers();
      visualFallbackRequestRef.current = requestId;
      setVoiceNotice('目前以視覺動作回饋呈現（裝置語音未啟用）');
      setVoiceState('speaking');
      fallbackTimerRef.current = window.setTimeout(() => {
        if (speechRequestRef.current !== requestId) return;
        fallbackTimerRef.current = null;
        visualFallbackRequestRef.current = null;
        setVoiceState('idle');
      }, Math.min(Math.max(cleanText.length * 150, 1800), 12000));
    };

    if (!speechSynthesisSupported) {
      setVoiceNotice('此瀏覽器無法朗讀語音，將以視覺動作回饋呈現。');
      startVisualFallback();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'zh-TW';
    utterance.pitch = speaker.pitch;
    utterance.rate = speaker.rate;
    const voices = window.speechSynthesis.getVoices();
    const voice =
      voices.find((candidate) => candidate.lang.toLowerCase().includes('zh-tw')) ??
      voices.find((candidate) => candidate.lang.toLowerCase().startsWith('zh'));
    if (voice) utterance.voice = voice;

    utterance.onstart = () => {
      if (speechRequestRef.current !== requestId) return;
      clearSpeechTimers();
      visualFallbackRequestRef.current = null;
      setVoiceNotice('');
      setVoiceState('speaking');
    };
    utterance.onend = () => {
      if (
        speechRequestRef.current !== requestId ||
        visualFallbackRequestRef.current === requestId
      ) {
        return;
      }
      clearSpeechTimers();
      setVoiceState('idle');
    };
    utterance.onerror = (event) => {
      if (
        speechRequestRef.current !== requestId ||
        event.error === 'canceled' ||
        event.error === 'interrupted'
      ) {
        return;
      }
      startVisualFallback();
    };

    try {
      window.speechSynthesis.speak(utterance);
      speechStartTimerRef.current = window.setTimeout(() => {
        if (
          speechRequestRef.current === requestId &&
          !window.speechSynthesis.speaking &&
          !window.speechSynthesis.pending
        ) {
          startVisualFallback();
        }
      }, 400);
    } catch (error) {
      console.error('Unable to start speech synthesis:', error);
      setVoiceNotice('語音朗讀暫時無法播放，改以視覺動作回饋呈現。');
      startVisualFallback();
    }
  };

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || isSending) return;

    const targetMode = mode;
    const targetMentorId = mentorId;
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      mode: targetMode,
      content: text,
      timestamp: new Date().toLocaleTimeString('zh-TW', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessagesByMode((prev) => ({
      ...prev,
      [targetMode]: [...prev[targetMode], userMessage],
    }));
    setInput('');
    setIsSending(true);
    setVoiceNotice('');

    try {
      const reply = await getCompanionReply(
        targetMode,
        text,
        messagesByMode[targetMode],
        apiKey,
        targetMentorId
      );
      const aiMessage: ChatMessage = {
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
        [targetMode]: [...prev[targetMode], aiMessage],
      }));
      if (speechEnabled && mentorIdRef.current === targetMentorId) {
        speakText(
          reply.content,
          targetMentorId,
          targetMode === 'treehole' ? 'comfort' : 'encourage'
        );
      }
    } catch (error) {
      console.error('Unable to get a companion reply:', error);
      setVoiceNotice('學長姐暫時沒有回應成功，請再送出一次或改用文字對話。');
    } finally {
      setIsSending(false);
    }
  };

  const handleStartListening = () => {
    const Recognition =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;
    if (!Recognition) {
      setVoiceNotice('目前瀏覽器不支援語音辨識，已為你準備下方文字輸入框。');
      inputRef.current?.focus();
      return;
    }

    if (voiceState === 'listening') {
      recognitionRef.current?.stop();
      setVoiceState('idle');
      return;
    }

    stopSpeaking();
    const recognition = new Recognition();
    recognition.lang = 'zh-TW';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onstart = () => {
      setVoiceState('listening');
      setVoiceNotice('正在聆聽，說完後會自動送出。');
    };
    recognition.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) finalTranscript += transcript;
        else interimTranscript += transcript;
      }

      if (interimTranscript) setInput(interimTranscript);
      if (finalTranscript.trim()) {
        const transcript = finalTranscript.trim();
        setInput(transcript);
        void handleSend(transcript);
      }
    };
    recognition.onerror = (event) => {
      setVoiceState('idle');
      setVoiceNotice(
        event.error === 'not-allowed'
          ? '麥克風權限尚未開啟，請允許此網站使用麥克風，或改用文字輸入。'
          : '沒有收到清楚的語音，請再試一次或改用文字輸入。'
      );
    };
    recognition.onend = () => {
      setVoiceState((current) => (current === 'listening' ? 'idle' : current));
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    setVoiceNotice('');
    try {
      recognition.start();
    } catch (error) {
      recognitionRef.current = null;
      setVoiceState('idle');
      setVoiceNotice('無法啟動麥克風，請稍後再試或改用文字輸入。');
      console.error('Unable to start speech recognition:', error);
    }
  };

  const handleSelectMentor = (nextMentorId: MentorId) => {
    recognitionRef.current?.stop();
    stopSpeaking();
    setVoiceState('idle');
    setMentorId(nextMentorId);
    setIsMentorPickerOpen(false);
    setVoiceNotice('');
  };

  const handleToggleSpeech = () => {
    const nextEnabled = !speechEnabled;
    setSpeechEnabled(nextEnabled);
    if (!nextEnabled) stopSpeaking();
    else setVoiceNotice('已開啟回覆朗讀；新回覆會以學長姐的語音設定播放。');
  };

  const handleResetBreathing = () => {
    setBreathingActive(false);
    setSecondsLeft(120);
    setBreathingDone(false);
  };

  const avatarState: MentorAnimationState =
    voiceState === 'listening'
      ? 'listening'
      : voiceState === 'speaking'
        ? 'speaking'
        : isSending
          ? 'thinking'
          : 'idle';
  const latestReply = lastAiMessage?.content ?? mentor.introduction;
  const userListening = voiceState === 'listening';
  const mentorRoomTitle = `${mentor.name}${mentorId === 'zhe' ? '學長' : '學姊'}談心室`;
  const roomStatus =
    voiceState === 'speaking'
      ? `${mentor.name}說說看`
      : voiceState === 'listening'
        ? `${mentor.name}在聽`
        : isSending
          ? `${mentor.name}想一下`
          : `${mentor.name}在聽`;

  return (
    <section className="scholar-room space-y-6" aria-label={mentorRoomTitle}>
      <section className="room-header flex flex-col justify-between gap-4 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-4 shadow-xs sm:flex-row sm:items-center sm:p-5">
        <div>
          <h2 className="text-lg font-extrabold text-[var(--text-main)]">
            {mentorRoomTitle}
          </h2>
          <p className="room-sub text-xs text-[var(--text-muted)]">
            {mode === 'treehole'
              ? '這裡很安全，慢慢說就好。'
              : '課業卡關也沒關係，我們一起拆成清楚的小步驟。'}
          </p>
        </div>
        <div className="inline-flex rounded-2xl border border-[var(--border-soft)] bg-white p-1">
          <button
            type="button"
            onClick={() => setMode('socratic')}
            aria-pressed={mode === 'socratic'}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              mode === 'socratic'
                ? 'bg-[var(--color-primary)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Lightbulb className="h-4 w-4" />
            <span>課業陪練</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('treehole')}
            aria-pressed={mode === 'treehole'}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              mode === 'treehole'
                ? 'bg-[var(--color-primary)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            <Heart className="h-4 w-4" />
            <span>情緒樹洞</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="space-y-4 xl:col-span-8">
          <div className={`stage-area mentor-stage mentor-stage-${mentor.scene} relative aspect-[4/3] overflow-hidden rounded-3xl border border-[var(--border-warm)] shadow-xs sm:aspect-video`}>
            <MentorSchoolScene scene={mentor.scene} />

            <div className="absolute left-3 right-3 top-3 z-20 flex items-start justify-between gap-2 sm:left-5 sm:right-5 sm:top-5">
              <div className="flex min-w-0 items-center gap-2 rounded-xl border border-white/70 bg-white/90 px-3 py-2 text-xs font-bold text-[var(--text-main)] shadow-xs sm:text-sm">
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[var(--color-primary)]" />
                <span className="truncate">連線中｜與 {mentor.name} 視訊談心</span>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <div className="rounded-xl bg-[#23272A]/75 px-3 py-2 font-mono text-xs font-semibold text-white sm:text-sm">
                  {callTime}
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-white/60 bg-white/85 px-1.5 py-1 text-[8px] font-bold text-[var(--text-warm)] shadow-xs sm:gap-1.5 sm:px-2 sm:text-[9px]">
                  <span className="mentor-signal"><span /><span /><span /></span>
                  HD 1080p・暖光模式
                </div>
              </div>
            </div>

            <span
              id="scholar-status-badge"
              role="status"
              aria-live="polite"
              className="status-pill absolute left-3 top-14 z-20 rounded-full border border-white/70 bg-white/90 px-2.5 py-1 text-[10px] font-bold text-[var(--text-warm)] shadow-xs sm:left-5 sm:top-16 sm:text-xs"
            >
              {roomStatus}
            </span>

            <div className="absolute inset-0 z-10 flex items-center justify-center pt-10 sm:pt-12">
              <div className="avatar-frame h-[82%] max-h-80 w-[48%] max-w-80">
                <MentorAvatar
                  mentorId={mentorId}
                  state={avatarState}
                  emotion={avatarEmotion}
                />
              </div>
            </div>

            <div className="absolute bottom-3 left-3 z-20 max-w-[62%] rounded-2xl border border-white/70 bg-white/90 p-3 shadow-xs sm:bottom-5 sm:left-5 sm:max-w-[55%] sm:p-4">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[var(--color-primary)]">
                {voiceState === 'speaking' ? (
                  <AudioLines className="h-3.5 w-3.5 animate-pulse" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[var(--color-warm-amber)]" />
                )}
                <span>
                  {isSending ? `${mentor.name}正在想一想…` : `${mentor.name}・${mentor.specialty}`}
                </span>
              </div>
              <p className="line-clamp-3 text-xs leading-relaxed text-[var(--text-warm)] sm:text-sm">
                {latestReply}
              </p>
            </div>

            <div className="absolute bottom-3 right-3 z-20 w-28 rounded-2xl border-2 border-white/90 bg-[var(--bg-warm-soft)] p-2 shadow-md sm:bottom-5 sm:right-5 sm:w-36">
              <div className="flex h-14 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-primary)_9%,white)] sm:h-20">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[var(--color-primary)] shadow-xs sm:h-12 sm:w-12">
                  <UserRound className="h-6 w-6" />
                </div>
              </div>
              <div className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-[var(--text-main)] sm:text-xs">
                {userListening ? (
                  <Mic className="h-3 w-3 text-[var(--color-primary)]" />
                ) : (
                  <MicOff className="h-3 w-3 text-[var(--text-muted)]" />
                )}
                <span className="truncate">國一新手冒險者</span>
              </div>
              <div className="text-[9px] text-[var(--text-muted)] sm:text-[10px]">
                {userListening ? '麥克風收音中' : '麥克風待機'}
              </div>
            </div>
          </div>

          <div className="action-bar flex flex-wrap items-center justify-center gap-2 rounded-3xl border border-[var(--border-soft)] bg-white p-3 shadow-xs sm:gap-3 sm:p-4">
            <button
              type="button"
              onClick={handleStartListening}
              aria-pressed={userListening}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold text-white shadow-xs transition sm:min-w-48 ${
                userListening
                  ? 'bg-[var(--color-warm-orange)] hover:bg-[var(--color-warm-orange-hover)]'
                  : 'bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]'
              }`}
            >
              {userListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              <span>{userListening ? '停止收音' : '點擊開始說話'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsMentorPickerOpen((open) => !open)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] px-4 py-3 text-xs font-bold text-[var(--text-main)] hover:bg-[var(--bg-peach-soft)] sm:text-sm"
            >
              <UserRound className="h-4 w-4 text-[var(--color-warm-orange)]" />
              <span>切換學長姐</span>
            </button>
            <button
              id="toggle-speech-btn"
              type="button"
              onClick={handleToggleSpeech}
              aria-pressed={speechEnabled}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[var(--border-soft)] bg-white px-4 py-3 text-xs font-bold text-[var(--text-main)] hover:bg-[var(--bg-page)] sm:text-sm"
            >
              {speechEnabled ? <Volume2 className="h-4 w-4 text-[var(--color-primary)]" /> : <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />}
              <span>{speechEnabled ? '朗讀開啟' : '朗讀靜音'}</span>
            </button>
            <button
              id="replay-btn"
              type="button"
              onClick={() =>
                lastAiMessage &&
                speakText(
                  lastAiMessage.content,
                  mentorId,
                  lastAiMessage.mode === 'treehole' ? 'comfort' : 'encourage'
                )
              }
              disabled={!lastAiMessage}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[var(--border-soft)] bg-white px-4 py-3 text-xs font-bold text-[var(--text-main)] hover:bg-[var(--bg-page)] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              <RotateCcw className="h-4 w-4 text-[var(--color-warm-orange)]" />
              <span>重聽回覆</span>
            </button>
          </div>

          {isMentorPickerOpen && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="選擇學長姐">
              {MENTOR_LIST.map((candidate) => (
                <button
                  key={candidate.id}
                  type="button"
                  onClick={() => handleSelectMentor(candidate.id)}
                  aria-pressed={mentorId === candidate.id}
                  className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                    mentorId === candidate.id
                      ? 'border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_8%,white)]'
                      : 'border-[var(--border-warm)] bg-[var(--bg-warm-soft)] hover:bg-[var(--bg-peach-soft)]'
                  }`}
                >
                  <div className="h-16 w-16 shrink-0">
                    <MentorAvatar mentorId={candidate.id} state="idle" />
                  </div>
                  <span>
                    <span className="block text-sm font-extrabold text-[var(--text-main)]">
                      {candidate.role}
                    </span>
                    <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
                      {candidate.specialty}
                    </span>
                  </span>
                  {mentorId === candidate.id && (
                    <Check className="ml-auto h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                  )}
                </button>
              ))}
            </div>
          )}

          <form
            className="input-bar flex gap-2 rounded-3xl border border-[var(--border-soft)] bg-white p-3 shadow-xs sm:p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSend();
            }}
          >
            <input
              id="user-input"
              ref={inputRef}
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={
                speechRecognitionSupported
                  ? '也可以在這裡打字，安靜地和學長姐聊聊…'
                  : '瀏覽器不支援語音辨識，請在這裡輸入訊息…'
              }
              className="min-w-0 flex-1 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-main)] outline-none focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15"
            />
            <button
              id="send-btn"
              type="submit"
              disabled={!input.trim() || isSending}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">傳送</span>
            </button>
          </form>

          {voiceNotice && (
            <p role="status" className="rounded-xl bg-[var(--bg-warm-soft)] px-3 py-2 text-xs text-[var(--text-warm)]">
              {voiceNotice}
            </p>
          )}
          {(!speechRecognitionSupported || !speechSynthesisSupported) && (
            <p className="text-xs text-[var(--text-muted)]">
              瀏覽器語音功能可能不完整；文字輸入與回覆紀錄仍可正常使用。
            </p>
          )}

          <div className="quick-prompts flex flex-wrap gap-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void handleSend(prompt)}
                disabled={isSending}
                className="rounded-full border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-warm)] transition hover:bg-[var(--bg-peach-soft)] disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="max-h-64 space-y-3 overflow-y-auto rounded-3xl border border-[var(--border-soft)] bg-white p-4">
            <h3 className="text-sm font-extrabold text-[var(--text-main)]">談心紀錄</h3>
            {currentMessages.length === 0 && (
              <p className="text-xs text-[var(--text-muted)]">
                {mentor.name}已在線上。選一個話題、按住／點擊麥克風，或直接打字開始。
              </p>
            )}
            {currentMessages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                  message.role === 'ai'
                    ? 'border border-dashed border-[var(--border-warm)] bg-[var(--bg-peach-soft)] text-[var(--text-warm)]'
                    : 'ml-auto bg-[var(--color-primary)] text-white'
                }`}
              >
                {message.role === 'ai' && message.hintTag && (
                  <div className="mb-1 text-[10px] font-bold text-[var(--color-primary)]">
                    {message.hintTag}
                  </div>
                )}
                {message.content}
                <div className={`mt-1 text-[10px] ${message.role === 'ai' ? 'text-[var(--text-muted)]' : 'text-white/75'}`}>
                  {message.timestamp}
                </div>
              </div>
            ))}
            {isSending && (
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                <Bot className="h-4 w-4 animate-bounce" />
                <span>{mentor.name}正在整理回覆…</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        </section>

        <aside className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-5 shadow-xs xl:col-span-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-peach-soft)] text-[var(--color-warm-orange)]">
              <Wind className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[var(--text-main)]">2 分鐘呼吸減壓引導</h3>
              <p className="text-[11px] text-[var(--text-muted)]">4-2-6 節奏，讓大腦慢慢放鬆</p>
            </div>
          </div>

          <div className="my-7 flex justify-center">
            <div className="relative flex h-44 w-44 items-center justify-center">
              <div
                className={`absolute inset-0 rounded-full border border-[var(--color-warm-amber)]/35 bg-[var(--bg-peach-soft)] shadow-[0_0_30px_rgba(230,161,69,0.28)] transition-transform duration-1000 ease-in-out ${breathScale}`}
              />
              <div className="relative z-10 flex h-32 w-32 flex-col items-center justify-center rounded-full border border-white/80 bg-white/90 shadow-sm">
                <span className="text-2xl font-extrabold tracking-tight text-[var(--text-main)]">
                  {formatTimer(secondsLeft)}
                </span>
                <span className="mt-1 px-2 text-center text-xs font-bold text-[var(--text-warm)]">
                  {breathingDone ? '完成減壓！' : breathPhase}
                </span>
              </div>
            </div>
          </div>

          {breathingDone ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-warm)] bg-[var(--bg-peach-soft)] p-3 text-center text-xs font-bold text-[var(--text-warm)]">
              ✨ 已經接住自己 2 分鐘了！「情緒韌性」雷達圖已自動 +3 分！
            </div>
          ) : (
            <p className="text-center text-xs leading-relaxed text-[var(--text-muted)]">
              覺得心慌或書看不進去時，先跟著光圈呼吸 2 分鐘，完成後會幫「情緒韌性」補血！
            </p>
          )}

          <div className="mt-4 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setBreathingActive((previous) => !previous)}
              disabled={secondsLeft === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[var(--color-primary-hover)] disabled:opacity-40"
            >
              {breathingActive ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span>暫停引導</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>{secondsLeft < 120 ? '繼續呼吸' : '開始深呼吸'}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleResetBreathing}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-soft)] bg-white px-3 py-2 text-xs font-bold text-[var(--text-main)] hover:bg-[var(--bg-page)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>重置</span>
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
};
