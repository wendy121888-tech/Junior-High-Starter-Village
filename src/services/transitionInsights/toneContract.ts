export interface TransitionTone {
  readonly empathyOpening: string;
  readonly reflectionPrompt: string;
}

export const transitionToneOrigin = 'http://127.0.0.1:5173';
export const transitionToneHost = '127.0.0.1';
export const transitionTonePort = 5174;
export const transitionTonePath = '/transition-insights-enhance';

const empathyOptions = new Map([
  ['擔心讓家人失望，可能讓小考的挫折更難受。謝謝你願意說出來。', '擔心家人失望時，考試的挫折可能更難受。謝謝你願意聊聊。'],
  ['一下子要準備好幾科，覺得不知道從哪裡開始很自然。', '好幾科要準備時，一時不知道先讀哪科，這種感覺很常見。'],
  ['聽起來這件事讓你很不好受。我們可以先停一下，慢慢找一小步。', '聽起來這件事不好受。可以先停一下，再慢慢找一個小步驟。'],
  ['到新班級重新熟悉人和環境需要時間，開口不必一步到位。', '在新班級熟悉彼此需要時間，開口可以慢慢來。'],
  ['行程排不開時，留一點時間休息也很重要。我們可以先找一件最急的事。', '事情排得滿時，休息也值得留一點空間。我們可以先看看哪一件最急。'],
  ['你可以按自己的步調選擇一個容易開始的方法。', '可以照自己的步調，選一種比較好開始的做法。'],
]);

const reflectionOptions = new Map([
  ['哪一件事最需要先做？你想留多少時間休息？', '你想先做哪一件事，又想留多少時間休息？'],
  ['如果只挑一題或一小段，你會想從哪裡開始？', '只選一題或一小段的話，你會怎麼選？'],
  ['哪一項作業可以先做一小部分，剩下的等一下再安排？', '哪份作業適合先做一小段，剩下的待會再安排？'],
  ['如果可以先停一下，你想休息、聊聊，還是試一個小步驟？', '如果先停一停，你比較想休息、聊聊，還是試一小步？'],
  ['如果想開口，有哪個人或哪一句話會讓你比較自在？', '想開口的話，跟誰說或用哪一句話會比較自在？'],
  ['如果只做一小步，哪一件事會讓你比較好開始？', '只做一小步的話，哪一件事比較容易開始？'],
]);

function readTone(value: unknown): TransitionTone | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  if (Object.keys(value).length !== 2 || !Object.hasOwn(value, 'empathyOpening') || !Object.hasOwn(value, 'reflectionPrompt')) return;
  const { empathyOpening, reflectionPrompt } = value as Record<string, unknown>;
  if (typeof empathyOpening !== 'string' || !empathyOpening.length || empathyOpening.length > 140 ||
      typeof reflectionPrompt !== 'string' || !reflectionPrompt.length || reflectionPrompt.length > 100) return;
  return { empathyOpening, reflectionPrompt };
}

// Exact, pre-reviewed wording prevents accidental export of a dynamic field with a safe-looking key.
export function readTransitionToneRequest(value: unknown): TransitionTone | undefined {
  const tone = readTone(value);
  if (tone && empathyOptions.has(tone.empathyOpening) && reflectionOptions.has(tone.reflectionPrompt)) return tone;
}

export function transitionToneOptions(tone: TransitionTone) {
  return {
    empathyOpening: [tone.empathyOpening, empathyOptions.get(tone.empathyOpening)!],
    reflectionPrompt: [tone.reflectionPrompt, reflectionOptions.get(tone.reflectionPrompt)!],
  };
}

export function readTransitionToneResponse(value: unknown, request: TransitionTone): TransitionTone | undefined {
  if (!readTransitionToneRequest(request)) return;
  const tone = readTone(value);
  const choices = transitionToneOptions(request);
  if (tone && choices.empathyOpening.includes(tone.empathyOpening) &&
      choices.reflectionPrompt.includes(tone.reflectionPrompt)) return tone;
}
