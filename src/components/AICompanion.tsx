import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Check,
  Heart,
  HeartHandshake,
  ImagePlus,
  Lightbulb,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Upload,
  UserRound,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { MENTOR_LIST, MENTORS, DEFAULT_MENTOR_ID, MentorId } from '../data/mentors';
import { SOCRATIC_PROMPTS, TREEHOLE_PROMPTS } from '../data/initialData';
import {
  getCompanionReply,
  getVisionSceneReply,
  VisionSceneExample,
  VisionSceneResult,
} from '../services/aiService';
import { SimpleCompanionSkill } from '../services/simpleCompanionSkill';
import { analyzeCompanionTurn, analyzeCompanionVision, checkCompanionVoiceDraft, formatCompanionFeedback } from '../services/transitionInsights/companionIntegration';
import type { TransitionFeedbackBundle } from '../types/transitionInsights';
import { ChatMessage, CompanionMode } from '../types/village';
import MentorAvatar, { MentorAnimationState, MentorEmotion } from './MentorAvatar';
import MentorSchoolScene from './MentorSchoolScene';

interface AICompanionProps {
  growthPreview?: boolean;
  onBoostResilience: (reason: string) => void;
}

type VoiceState = 'idle' | 'listening' | 'speaking';

function stopRecognition(recognition: SpeechRecognitionLike | null) {
  if (!recognition) return;
  const abort = (recognition as SpeechRecognitionLike & { abort?: () => void }).abort;
  try {
    if (abort) abort.call(recognition);
    else recognition.stop();
  } catch {
    // A browser may have already ended recognition. Its callbacks are detached by identity.
  }
}

export const AICompanion: React.FC<AICompanionProps> = ({
  onBoostResilience,
  growthPreview,
}) => {
  const [mode, setMode] = useState<CompanionMode>('socratic');
  const [mentorId, setMentorId] = useState<MentorId>(DEFAULT_MENTOR_ID);
  const [isMentorPickerOpen, setIsMentorPickerOpen] = useState(false);
  const [messagesByMode, setMessagesByMode] = useState<
    Record<CompanionMode, ChatMessage[]>
  >({ socratic: [], treehole: [] });
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<TransitionFeedbackBundle | null>(null);
  const [voiceDraft, setVoiceDraft] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const previousDraft = useRef<string | null>(null);
  const safetyActive = useRef(false);
  const visionGeneration = useRef(0);
  const lastLocalTurn = useRef('');
  const messageSequence = useRef(0);
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [voiceLabel, setVoiceLabel] = useState('小晴在聽');
  const [avatarEmotion, setAvatarEmotion] = useState<MentorEmotion>('encourage');
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [callSeconds, setCallSeconds] = useState(0);

  const [breathingActive, setBreathingActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [breathingDone, setBreathingDone] = useState(false);
  const [visionExample, setVisionExample] = useState<VisionSceneExample>('schedule');
  const previewUrl = useRef<string | null>(null);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [visionResult, setVisionResult] = useState<VisionSceneResult | null>(null);
  const [visionFeedback, setVisionFeedback] = useState<Extract<TransitionFeedbackBundle, { mode: 'education' }> | null>(null);
  const [isVisionLoading, setIsVisionLoading] = useState(false);
  const visionInputRef = useRef<HTMLInputElement>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const safetyHeading = useRef<HTMLHeadingElement>(null);
  const speechEnabledRef = useRef(speechEnabled);
  const companionSkillRef = useRef<SimpleCompanionSkill | null>(null);
  if (!companionSkillRef.current) {
    companionSkillRef.current = new SimpleCompanionSkill();
  }

  const mentor = MENTORS[mentorId];
  const safetyFeedback = feedback?.mode === 'safety' ? feedback : null;
  useEffect(() => {
    if (safetyFeedback) safetyHeading.current?.focus();
  }, [safetyFeedback]);
  const currentMessages = messagesByMode[mode];
  const lastAiMessage = [...currentMessages].reverse().find((message) => message.role === 'ai');
  const quickPrompts = mode === 'socratic' ? SOCRATIC_PROMPTS : TREEHOLE_PROMPTS;
  const speechRecognitionSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const speechSynthesisSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  speechEnabledRef.current = speechEnabled;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentMessages]);

  useEffect(() => {
    const timer = window.setInterval(() => setCallSeconds((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!breathingActive || safetyFeedback) return;

    const timer = window.setTimeout(() => {
      if (safetyActive.current) return;
      setSecondsLeft(secondsLeft - 1);
      if (secondsLeft === 1) {
        setBreathingActive(false);
        setBreathingDone(true);
        onBoostResilience('完成 2 分鐘樹洞呼吸減壓練習');
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [breathingActive, onBoostResilience, safetyFeedback, secondsLeft]);

  useEffect(() => () => {
    visionGeneration.current += 1;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    stopRecognition(recognition);
    companionSkillRef.current?.stop();
  }, []);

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

  const stopSpeaking = (speakerId = mentorId) => {
    companionSkillRef.current?.stop();
    setVoiceState((current) => (current === 'speaking' ? 'idle' : current));
    setVoiceLabel(`${MENTORS[speakerId].name}在聽`);
  };

  const playReply = (
    text: string,
    speakerId = mentorId,
    emotion: MentorEmotion = 'encourage'
  ) => {
    const speaker = MENTORS[speakerId];
    setAvatarEmotion(emotion);
    setVoiceNotice('');
    companionSkillRef.current?.playReply(text, {
      speaker: speaker.name,
      enabled: speechEnabledRef.current,
      pitch: speaker.pitch,
      rate: speaker.rate,
      onChange: (state) => {
        setVoiceState(state.mode);
        setVoiceLabel(state.label);
      },
      onNotice: setVoiceNotice,
    });
  };

  function stopCapture() {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    stopRecognition(recognition);
    setIsCapturing(false);
    setVoiceState(current => current === 'listening' ? 'idle' : current);
    setVoiceLabel(`${mentor.name}在聽`);
  }

  function cancelVoiceDraft() {
    stopCapture();
    if (previousDraft.current !== null) setInput(previousDraft.current);
    previousDraft.current = null;
    setVoiceDraft(false);
    setVoiceNotice('');
    lastLocalTurn.current = '';
  }

  function showSafety(result: Extract<TransitionFeedbackBundle, { mode: 'safety' }>) {
    safetyActive.current = true;
    clearVision();
    stopSpeaking();
    handleResetBreathing();
    setFeedback(result);
  }

  const handleSend = async (textOverride?: string) => {
    if (recognitionRef.current || (textOverride !== undefined && voiceDraft) || isSending) return;
    const text = (textOverride ?? input).trim();
    if (!text || text === lastLocalTurn.current) return;
    const result = analyzeCompanionTurn(text, mode, voiceDraft ? 'confirmed_voice' : 'text');
    previousDraft.current = null;
    setVoiceDraft(false);
    setInput('');
    setVoiceNotice('');

    if (result.mode === 'safety') {
      lastLocalTurn.current = '';
      showSafety(result);
      return;
    }

    safetyActive.current = false;
    setFeedback(result);
    lastLocalTurn.current = text;
    const localReply = formatCompanionFeedback(result.forCompanion);
    const timestamp = new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const id = ++messageSequence.current;
    const userMessage: ChatMessage = { id: 'user-' + id, role: 'user', mode, content: text, timestamp };

    // 先顯示 v2 本機安心回饋（立即可用），再嘗試雙軌後端 AI 增強回覆。
    setMessagesByMode((prev) => ({
      ...prev,
      [mode]: [
        ...prev[mode],
        userMessage,
        { id: 'local-' + id, role: 'ai', mode, content: localReply, hintTag: '本地安心回饋', timestamp },
      ],
    }));
    playReply(localReply, mentorId, mode === 'treehole' ? 'comfort' : 'encourage');

    // 雙軌：優先後端 Gemini（/api/chat）；失敗/離線由 aiService 自動退回 localCompanionEngine 本機規則。
    setIsSending(true);
    try {
      const historyForApi = [...messagesByMode[mode], userMessage];
      const reply = await getCompanionReply(mode, text, historyForApi, mentorId);

      if (reply.content.trim() && reply.content.trim() !== localReply.trim()) {
        const aiTimestamp = new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
        const aiMessage: ChatMessage = {
          id: `ai-${Date.now()}`,
          role: 'ai',
          mode,
          content: reply.content,
          hintTag: reply.hintTag,
          timestamp: aiTimestamp,
        };
        setMessagesByMode((prev) => ({ ...prev, [mode]: [...prev[mode], aiMessage] }));
        if (!reply.isLiveAI) {
          setVoiceNotice('目前後端 AI 暫時不可用，已自動切換本機陪伴模式（對話不中斷）。');
        }
        playReply(reply.content, mentorId, mode === 'treehole' ? 'comfort' : 'encourage');
      } else if (!reply.isLiveAI) {
        setVoiceNotice('目前使用本機陪伴模式（離線或 AI 暫時不可用），我還是會一直陪你。');
      }
    } catch (error) {
      console.error('Unable to get a companion reply:', error);
      setVoiceNotice('後端 AI 這次沒有回應，已保留本機安心回饋。');
    } finally {
      setIsSending(false);
    }
  };

  const handleStartListening = () => {
    const Recognition = typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;
    if (!Recognition) {
      setVoiceNotice('目前瀏覽器不支援語音辨識，請使用下方文字輸入框。');
      inputRef.current?.focus();
      return;
    }

    if (recognitionRef.current) {
      stopCapture();
      setVoiceNotice('已停止收音。若已有草稿，請先確認文字。');
      inputRef.current?.focus();
      return;
    }
    if (voiceDraft) return;
    stopSpeaking();
    previousDraft.current = input;
    const recognition = new Recognition();
    recognition.lang = 'zh-TW';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onstart = () => {
      if (recognitionRef.current !== recognition) return;
      setVoiceState('listening');
      setVoiceLabel(`${mentor.name}在聽`);
      setVoiceNotice('正在辨識；文字會先放在草稿，等你確認後再傳送。');
    };
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      const transcript = Array.from(event.results, result => result[0]?.transcript ?? '').join('').trim();
      if (!transcript) return;
      setInput(transcript);
      setVoiceDraft(true);
      lastLocalTurn.current = '';
      const safety = checkCompanionVoiceDraft(transcript);
      if (safety) {
        stopCapture();
        showSafety(safety);
        setVoiceNotice('已停止收音。你可以先確認自己的安全，再決定是否送出草稿。');
      } else if (Array.from(event.results).every(result => result.isFinal)) {
        setVoiceNotice('辨識完成。請確認或修改草稿，再按傳送。');
      }
    };
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      stopCapture();
      setVoiceNotice(event.error === 'not-allowed'
        ? '麥克風權限尚未開啟，可以改用文字輸入。'
        : '語音辨識沒有完成；你可以編輯已有的草稿，或改用文字輸入。');
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setIsCapturing(false);
      setVoiceState(current => current === 'listening' ? 'idle' : current);
      setVoiceLabel(`${mentor.name}在聽`);
      setVoiceNotice('已停止收音。若已有草稿，請確認或修改後再傳送。');
    };

    recognitionRef.current = recognition;
    setIsCapturing(true);
    setVoiceNotice('正在啟動語音辨識。');
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      previousDraft.current = null;
      setIsCapturing(false);
      setVoiceState('idle');
      setVoiceNotice('無法啟動麥克風，請稍後再試或改用文字輸入。');
    }
  };

  const handleSelectMentor = (nextMentorId: MentorId) => {
    cancelVoiceDraft();
    clearVision();
    stopSpeaking(nextMentorId);
    setVoiceState('idle');
    setMentorId(nextMentorId);
    setIsMentorPickerOpen(false);
  };

  const handleSelectMode = (nextMode: CompanionMode) => {
    if (mode === nextMode) return;
    cancelVoiceDraft();
    clearVision();
    stopSpeaking();
    setMode(nextMode);
  };

  const handleToggleSpeech = () => {
    const nextEnabled = !speechEnabled;
    speechEnabledRef.current = nextEnabled;
    setSpeechEnabled(nextEnabled);
    if (!nextEnabled) stopSpeaking();
    else setVoiceNotice('已開啟回覆朗讀；新回覆會以學長姐的語音設定播放。');
  };

  function clearVision() {
    visionGeneration.current += 1;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setUploadedImage(null);
    setVisionResult(null);
    setVisionFeedback(null);
    setIsVisionLoading(false);
  }

  function editVisionDraft(draft: VisionSceneResult) {
    const checked = analyzeCompanionVision({
      sceneType: visionExample, summary: draft.summary, caution: draft.caution, actions: draft.actions,
    }, mode, 'pending_confirmation');
    if (checked?.mode === 'safety') {
      showSafety(checked);
      return;
    }
    setVisionResult(draft);
  }

  async function analyzeVision() {
    if (safetyActive.current || isVisionLoading) return;
    const generation = ++visionGeneration.current;
    setIsVisionLoading(true);
    setVisionResult(null);
    setVisionFeedback(null);
    try {
      // The existing helper takes its local mock path when called with only a scene category.
      // The selected image remains a preview and the configured personal key is never read here.
      const draft = await getVisionSceneReply(visionExample);
      if (generation === visionGeneration.current && !safetyActive.current) editVisionDraft(draft);
    } catch {
      if (generation === visionGeneration.current) setVoiceNotice('本機模擬暫時無法完成，可以改用文字描述。');
    } finally {
      if (generation === visionGeneration.current) setIsVisionLoading(false);
    }
  }

  function confirmVision() {
    if (!visionResult || safetyActive.current) return;
    const result = analyzeCompanionVision({
      sceneType: visionExample, summary: visionResult.summary, caution: visionResult.caution, actions: visionResult.actions,
    }, mode, 'student_confirmed');
    if (result?.mode === 'safety') {
      showSafety(result);
    } else if (result?.mode === 'education') {
      setVisionResult(null);
      setVisionFeedback(result);
    }
  }

  const handleVisionUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || safetyActive.current) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setVoiceNotice('請選擇 8MB 以內的 PNG、JPEG、WebP 或 GIF 圖片。');
      return;
    }
    clearVision();
    previewUrl.current = URL.createObjectURL(file);
    setUploadedImage(previewUrl.current);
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
        : 'idle';
  const latestReply = safetyFeedback ? '可以先找可信任的大人陪你。' : lastAiMessage?.content ?? mentor.introduction;
  const userListening = voiceState === 'listening';
  const mentorRoomTitle = `${mentor.name}${mentorId === 'zhe' ? '學長' : '學姊'}談心室`;
  const roomStatus = voiceLabel;

  return (
    <section className="scholar-room space-y-6" aria-label={mentorRoomTitle}>
      <section className="room-header flex flex-col justify-between gap-4 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-4 shadow-xs sm:flex-row sm:items-center sm:p-5">
        <div>
          <h2 className="text-lg font-extrabold text-[var(--text-main)]">
            {mentorRoomTitle}
          </h2>
          <p className="room-sub text-xs text-[var(--text-muted)]">
            {mode === 'treehole'
              ? '可以按自己的步調，選擇想說的事。'
              : '課業卡關也沒關係，我們一起拆成清楚的小步驟。'}
          </p>
        </div>
        <div className="inline-flex rounded-2xl border border-[var(--border-soft)] bg-white p-1">
          <button
            type="button"
            onClick={() => handleSelectMode('socratic')}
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
            onClick={() => handleSelectMode('treehole')}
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
                <span className="truncate">與 {mentor.name} 本地談心</span>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <div className="rounded-xl bg-[#23272A]/75 px-3 py-2 font-mono text-xs font-semibold text-white sm:text-sm">
                  {callTime}
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-white/60 bg-white/85 px-1.5 py-1 text-[8px] font-bold text-[var(--text-warm)] shadow-xs sm:gap-1.5 sm:px-2 sm:text-[9px]">
                  <span className="mentor-signal"><span /><span /><span /></span>
                  角色陪伴・暖光模式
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
                  {mentor.name}・{mentor.specialty}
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
              aria-pressed={isCapturing}
              disabled={voiceDraft && !isCapturing}
              aria-describedby="voice-privacy"
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold text-white shadow-xs transition sm:min-w-48 ${
                userListening
                  ? 'bg-[var(--color-warm-orange)] hover:bg-[var(--color-warm-orange-hover)]'
                  : 'bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)]'
              }`}
            >
              {isCapturing ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              <span>{isCapturing ? '停止收音' : '點擊開始說話'}</span>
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
                playReply(
                  lastAiMessage.content,
                  mentorId,
                  lastAiMessage.mode === 'treehole' ? 'comfort' : 'encourage'
                )
              }
              disabled={!lastAiMessage || !!safetyFeedback}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[var(--border-soft)] bg-white px-4 py-3 text-xs font-bold text-[var(--text-main)] hover:bg-[var(--bg-page)] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              <RotateCcw className="h-4 w-4 text-[var(--color-warm-orange)]" />
              <span>重聽回覆</span>
            </button>
          </div>

          <p id="voice-privacy" className="text-xs leading-relaxed text-[var(--text-muted)]">
            語音辨識可能由瀏覽器的線上服務處理音訊。你可以改用文字；談心文字與確認後的草稿都只用於本地回饋。
          </p>

          {safetyFeedback && (
            <section aria-label="安全求助" role="status" className="space-y-2 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-4 text-sm leading-relaxed">
              <h3 ref={safetyHeading} tabIndex={-1} className="flex scroll-mt-36 items-center gap-2 font-extrabold focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]">
                <HeartHandshake aria-hidden="true" className="h-5 w-5" />安全求助
              </h3>
              <p>{safetyFeedback.safetyAlert.guidance}</p>
              <p>可以找可信任的成人、導師或學校輔導人員。這是初步提醒，無法取代真人的協助。</p>
              <p>不知道怎麼開口時，可以說：「{safetyFeedback.forCompanion.adultHelpOpening}」</p>
            </section>
          )}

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

          {!safetyFeedback && <section
            className="space-y-3 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-4"
            aria-label="圖片情境練習（本機模擬）"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-main)]">
                  <ImagePlus className="h-4 w-4 text-[var(--color-warm-orange)]" />
                  圖片情境練習（本機模擬）
                </h3>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  選檔只供本機預覽；本階段只用範例摘要做本機模擬，圖片不會外送。請勿選取含姓名、學號、班級、聯絡方式或私人對話的圖片。
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={visionInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={handleVisionUpload}
                />
                <button
                  type="button"
                  onClick={() => visionInputRef.current?.click()}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)]"
                >
                  <Upload className="h-4 w-4" />
                  選擇圖片
                </button>
                {uploadedImage && (
                  <button
                    type="button"
                    onClick={clearVision}
                    aria-label="取消圖片選取"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-white text-[var(--text-muted)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {uploadedImage && (
              <div className="overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-white p-2">
                <img
                  src={uploadedImage}
                  alt="選取圖片的本機預覽"
                  className="max-h-48 w-full rounded-xl object-contain"
                />
              </div>
            )}

            <div className="flex flex-wrap gap-2" aria-label="切換範例圖片">
              {([
                ['schedule', '課表範例'],
                ['exam', '考卷範例'],
                ['contact', '聯絡簿範例'],
              ] as [VisionSceneExample, string][]).map(([example, label]) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    visionGeneration.current += 1;
                    setVisionResult(null);
                    setVisionFeedback(null);
                    setVisionExample(example);
                  }}
                  aria-pressed={visionExample === example}
                  disabled={isVisionLoading}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    visionExample === example
                      ? 'border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_9%,white)] text-[var(--color-primary)]'
                      : 'border-[var(--border-warm)] bg-white text-[var(--text-muted)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void analyzeVision()} disabled={isVisionLoading}
                className="min-h-11 rounded-xl bg-[var(--color-primary)] px-3 text-xs font-bold text-white disabled:opacity-50">
                {isVisionLoading ? '正在準備模擬摘要…' : '確認開始本機模擬'}
              </button>
              <button type="button" onClick={clearVision} className="min-h-11 rounded-xl border border-[var(--border-warm)] bg-white px-3 text-xs font-bold">
                取消視覺流程
              </button>
              <button type="button" onClick={() => { clearVision(); inputRef.current?.focus(); }}
                className="min-h-11 rounded-xl border border-[var(--border-warm)] bg-white px-3 text-xs font-bold">
                改用文字描述
              </button>
            </div>

            {visionResult && (
              <div className="space-y-3 rounded-xl border border-[var(--border-warm)] bg-white p-4 text-sm font-sans">
                <p role="status" className="font-bold">模擬摘要 · 待你確認</p>
                <p className="text-xs text-[var(--text-muted)]">這是選定情境的範例文字，你可以修改成自己的情況。確認摘要不等於完成行動。</p>
                <label className="block">情境摘要
                  <textarea value={visionResult.summary} maxLength={300}
                    onChange={event => editVisionDraft({ ...visionResult, summary: event.target.value })}
                    className="mt-1 block w-full rounded-xl border border-[var(--border-soft)] p-2" />
                </label>
                <label className="block">需要留意的地方
                  <input value={visionResult.caution} maxLength={150}
                    onChange={event => editVisionDraft({ ...visionResult, caution: event.target.value })}
                    className="mt-1 block w-full rounded-xl border border-[var(--border-soft)] p-2" />
                </label>
                <button type="button" onClick={confirmVision} disabled={!visionResult.summary.trim()}
                  className="min-h-11 rounded-xl bg-[var(--color-primary)] px-3 text-xs font-bold text-white disabled:opacity-50">
                  確認摘要並取得本地建議
                </button>
              </div>
            )}
            {visionFeedback && <p role="status" className="whitespace-pre-line rounded-xl bg-white p-4 text-sm leading-relaxed">
              {formatCompanionFeedback(visionFeedback.forCompanion)}
            </p>}
          </section>}

          <form
            className="input-bar flex min-w-0 gap-2 font-sans rounded-3xl border border-[var(--border-soft)] bg-white p-3 shadow-xs sm:p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSend();
            }}
          >
            <input
              id="user-input"
              ref={inputRef}
              type="text"
              aria-label={voiceDraft ? '確認語音草稿' : '談心文字'}
              disabled={isCapturing}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                lastLocalTurn.current = '';
              }}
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
              disabled={!input.trim() || isCapturing}
              aria-label={voiceDraft ? '確認並傳送草稿' : '傳送'}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">傳送</span>
            </button>
          </form>

          {voiceDraft && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span>語音草稿尚未送出。你可以修改，或確認後傳送。</span>
              <button type="button" onClick={cancelVoiceDraft}
                className="min-h-11 rounded-xl border border-[var(--border-soft)] bg-white px-3 font-semibold focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]">
                取消語音草稿
              </button>
            </div>
          )}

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

          {!safetyFeedback && <div className="quick-prompts flex flex-wrap gap-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void handleSend(prompt)}
                disabled={isCapturing || voiceDraft || isSending}
                className="rounded-full border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-warm)] transition hover:bg-[var(--bg-peach-soft)] disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>}
          <p className="rounded-xl border border-amber-100 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
            小提醒：這裡是安心練習的小天地，<span className="font-bold">請不要輸入真實姓名、地址、電話、學校座號</span>等個人隱私。
          </p>

          {!safetyFeedback && <div className="max-h-64 space-y-3 font-sans overflow-y-auto rounded-3xl border border-[var(--border-soft)] bg-white p-4">
            <h3 className="text-sm font-extrabold text-[var(--text-main)]">談心紀錄</h3>
            {currentMessages.length === 0 && (
              <p className="text-xs text-[var(--text-muted)]">
                {mentor.name}已準備好。選一個話題、點擊麥克風，或直接打字開始。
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
            <div ref={chatEndRef} />
          </div>}
        </section>

        {!safetyFeedback && <aside className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-warm-soft)] p-5 shadow-xs xl:col-span-4">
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
              {growthPreview ? '✨ 已完成 2 分鐘呼吸練習。' : '✨ 已經接住自己 2 分鐘了！「情緒韌性」雷達圖已自動 +3 分！'}
            </div>
          ) : (
            <p className="text-center text-xs leading-relaxed text-[var(--text-muted)]">
              {growthPreview ? '覺得心慌或書看不進去時，可以跟著光圈呼吸 2 分鐘。' : '覺得心慌或書看不進去時，先跟著光圈呼吸 2 分鐘，完成後會幫「情緒韌性」補血！'}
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
        </aside>}
      </div>
    </section>
  );
};

