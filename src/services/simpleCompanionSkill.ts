export type CompanionVisualMode = 'idle' | 'speaking';

export interface CompanionVisualState {
  mode: CompanionVisualMode;
  label: string;
}

export interface PlayCompanionReplyOptions {
  speaker?: string;
  enabled?: boolean;
  pitch?: number;
  rate?: number;
  onChange: (state: CompanionVisualState) => void;
  onNotice?: (message: string) => void;
}

export class SimpleCompanionSkill {
  private timer: number | null = null;
  private watcher: number | null = null;
  private session = 0;
  private visualFallbackSession: number | null = null;

  public formatVisionReply(
    summary: string,
    caution: string,
    actions: string[]
  ): string {
    const actionText = actions
      .map((action, index) => `${index + 1}. ${action}`)
      .join(' ');
    return `📌 關鍵資訊摘要：${summary} ⚠️ 學長姐避坑提醒：${caution} ✅ 下一步行動清單：${actionText}`;
  }

  private clearTimers(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.watcher !== null) {
      window.clearTimeout(this.watcher);
      this.watcher = null;
    }
  }

  public stop(): void {
    this.session += 1;
    this.visualFallbackSession = null;
    this.clearTimers();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (error) {
        console.error('Unable to cancel speech synthesis:', error);
      }
    }
  }

  private startVisualBeats(
    text: string,
    speaker: string,
    onChange: (state: CompanionVisualState) => void,
    id: number,
    onNotice?: (message: string) => void,
    notice?: string
  ): void {
    if (id !== this.session) return;
    if (this.watcher !== null) {
      window.clearTimeout(this.watcher);
      this.watcher = null;
    }
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.visualFallbackSession = id;
    if (notice) onNotice?.(notice);
    onChange({ mode: 'speaking', label: `${speaker}說說看` });
    this.timer = window.setTimeout(() => {
      if (id !== this.session) return;
      this.timer = null;
      this.visualFallbackSession = null;
      onChange({ mode: 'idle', label: `${speaker}在聽` });
    }, Math.min(Math.max(text.length * 150, 1800), 12000));
  }

  public playReply(
    rawText: string,
    options: PlayCompanionReplyOptions
  ): void {
    const speaker = (options.speaker || '小晴').trim();
    const onChange = options.onChange;
    const text = rawText
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();

    this.stop();
    const currentId = this.session;
    if (!text) {
      onChange({ mode: 'idle', label: `${speaker}在聽` });
      return;
    }

    const fallback = (notice?: string) => {
      this.startVisualBeats(
        text,
        speaker,
        onChange,
        currentId,
        options.onNotice,
        notice
      );
    };

    if (typeof window === 'undefined') {
      options.onNotice?.('目前環境無法使用瀏覽器語音。');
      onChange({ mode: 'idle', label: `${speaker}在聽` });
      return;
    }

    if (options.enabled === false) {
      fallback();
      return;
    }

    if (
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      fallback('此瀏覽器無法朗讀語音，改以視覺動作回饋呈現。');
      return;
    }

    let utterance: SpeechSynthesisUtterance;
    try {
      utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-TW';
      utterance.rate = options.rate ?? 1;
      utterance.pitch = options.pitch ?? 1.06;

      const voices = window.speechSynthesis.getVoices();
      const voice =
        voices.find((candidate) => candidate.lang.toLowerCase().includes('zh-tw')) ??
        voices.find((candidate) => candidate.lang.toLowerCase().includes('zh'));
      if (voice) utterance.voice = voice;
    } catch (error) {
      console.error('Unable to prepare speech synthesis:', error);
      fallback('無法準備語音朗讀，改以視覺動作回饋呈現。');
      return;
    }

    let started = false;
    utterance.onstart = () => {
      if (currentId !== this.session) return;
      started = true;
      if (this.timer !== null) {
        window.clearTimeout(this.timer);
        this.timer = null;
      }
      this.visualFallbackSession = null;
      if (this.watcher !== null) {
        window.clearTimeout(this.watcher);
        this.watcher = null;
      }
      onChange({ mode: 'speaking', label: `${speaker}說說看` });
    };
    utterance.onend = () => {
      if (
        currentId !== this.session ||
        this.visualFallbackSession === currentId
      ) {
        return;
      }
      if (this.watcher !== null) {
        window.clearTimeout(this.watcher);
        this.watcher = null;
      }
      onChange({ mode: 'idle', label: `${speaker}在聽` });
    };
    utterance.onerror = (event) => {
      if (
        currentId !== this.session ||
        this.visualFallbackSession === currentId
      ) {
        return;
      }
      if (event.error === 'canceled') {
        if (this.watcher !== null) {
          window.clearTimeout(this.watcher);
          this.watcher = null;
        }
        onChange({ mode: 'idle', label: `${speaker}在聽` });
        return;
      }
      fallback('語音朗讀暫時無法播放，改以視覺動作回饋呈現。');
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      console.error('Unable to start speech synthesis:', error);
      fallback('語音朗讀暫時無法播放，改以視覺動作回饋呈現。');
      return;
    }

    this.watcher = window.setTimeout(() => {
      if (
        currentId === this.session &&
        !started &&
        !window.speechSynthesis.speaking
      ) {
        fallback('語音朗讀沒有啟動，改以視覺動作回饋呈現。');
      }
    }, 450);
  }
}
