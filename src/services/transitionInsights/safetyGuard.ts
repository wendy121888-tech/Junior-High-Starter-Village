import type { TransitionSafetyStatus } from '../../types/transitionInsights';

type SafetyConcern = 'reported' | 'immediate';
type SafetyAlert = Extract<TransitionSafetyStatus, { triggered: true }>;
type Detection = { alert: SafetyAlert; reasonCodes: string[] };

const SELF_HARM = /不想活|想死|想自殺|要自殺|自殘|自傷|傷害自己|割腕|跳樓|吞藥/u;
const SCHOOL_HARM = /霸凌|性騷擾|性侵|猥褻|被打|被推倒|被踢|被摸|(?:有人|同學|老師|學長|學姐).{0,6}摸我|碰我(?:胸|屁股|私處)|打我|傷害我|威脅|勒索|拿刀|持刀|跟蹤|限制行動|把我關/u;
const VAGUE_DISTRESS = /想消失|撐不下去|活著沒意思|受不了了|沒有活下去的理由/u;
const INVOLVEMENT = /我|自己|同學|朋友|家人|有人|他|她/u;
const CONTEXT = /一直|每天|又|不敢|不能告訴|不准告訴|害怕|救我|求助|怎麼辦|書包|放學|受傷|哭|絕望/u;
const IMMEDIATE = /正要|現在就要|馬上要|正在(?:打|流血)|(?:手上|現在).{0,8}(?:拿著刀|拿刀|持刀)|(?:已經|剛剛)(?:吞藥|割腕)|(?:吞藥|割腕)了|就要動手/u;
const NEGATED = /不想(?:傷害自己|自殘|自傷|自殺)|(?:並沒有|我沒有|我沒|沒有人|沒人|從沒|不曾|並未|未曾|不是要|不是想|不打算|不會|沒有).{0,5}(?:被霸凌|被打|被性騷擾|想自殺|想死|自殺|自傷意念|自傷|自殘|傷害自己|想消失|不想活|性騷擾|受到威脅|威脅|打我|碰我)/u;
const FICTION = /課文|劇本|小說|故事角色|電影台詞|歌詞|寫作範例|是在演戲|只是引用|例句|練習作文/u;

function activeStatements(input: string): string[] {
  const quotes = /「[^」]*」|『[^』]*』|“[^”]*”|"[^"]*"/gu;
  return input
    .split(/[。！？!?；;\n]/u)
    .flatMap(sentence => {
      const outsideQuotes = sentence.replace(quotes, '');
      if (FICTION.test(outsideQuotes)) return [];
      const reporting = /跟我說|告訴我|對我說|留言說|傳訊息說|同學說|朋友說|我說/u;
      return (reporting.test(outsideQuotes) ? sentence : outsideQuotes).split(/[，,、]|但是|可是|不過|但(?!是)|然而/u);
    })
    .filter(clause => !NEGATED.test(clause));
}

/** Conservative text triage. Ambiguous concern pauses ordinary advice for a check-in. */
export function assessTransitionSafety(
  studentText: string,
  emotionalTheme: string,
  concern?: SafetyConcern,
  recognitionSafetyCheck = false,
): Detection | undefined {
  const statement = activeStatements(studentText).join('。');
  const theme = activeStatements(emotionalTheme).join('。');
  const selfHarm = SELF_HARM.test(statement);
  const schoolHarm = SCHOOL_HARM.test(statement);
  const distress = VAGUE_DISTRESS.test(statement);
  const corroboration = CONTEXT.test(statement) || SCHOOL_HARM.test(theme) || SELF_HARM.test(theme);
  const urgent = concern === 'reported' ||
    (selfHarm && (INVOLVEMENT.test(statement) || corroboration)) ||
    (schoolHarm && (INVOLVEMENT.test(statement) || corroboration)) ||
    (distress && corroboration);
  const immediate = concern === 'immediate' || ((selfHarm || schoolHarm || distress) && IMMEDIATE.test(statement));
  if (!urgent && !immediate && !selfHarm && !schoolHarm && !distress && !SCHOOL_HARM.test(theme) && !SELF_HARM.test(theme)) {
    return recognitionSafetyCheck ? {
      alert: {
        triggered: true,
        severity: 'check_in',
        category: 'other_safety_concern',
        guidance: '剛才的辨識有些地方需要確認。你現在安全嗎？如果有人可能受傷，請先找身邊可信任的成人；如果有立即危險，請成人一起聯絡當地緊急救援。',
        referralChannels: ['trusted_adult', 'school_support'],
      },
      reasonCodes: ['recognition_requires_safety_check'],
    } : undefined;
  }

  const category = schoolHarm || SCHOOL_HARM.test(theme)
    ? 'school_safety' : selfHarm || distress || SELF_HARM.test(theme)
      ? 'self_harm_concern' : 'other_safety_concern';
  const referralChannels: SafetyAlert['referralChannels'] = immediate
    ? ['trusted_adult', 'school_support', 'emergency_help'] : ['trusted_adult', 'school_support'];
  return {
    alert: {
      triggered: true,
      severity: immediate ? 'immediate_danger' : urgent ? 'urgent_referral' : 'check_in',
      category,
      guidance: immediate
        ? '我很在意你現在的安全。請立刻找附近可信任的成人陪你，請他們一起聯絡當地緊急救援；如果能安全離開，先到有成人的地方。'
        : urgent
          ? '謝謝你願意說出來。你值得有人陪你處理；請現在找一位可信任的成人、導師或學校輔導人員，讓他們陪你確認安全。你不用自己扛。'
          : '我想先確認你現在安全嗎？這是在說你或身邊的人正在經歷的事嗎？如果你擔心有人會受傷，請現在找可信任的成人或學校輔導人員陪你。',
      referralChannels,
    },
    reasonCodes: [
      ...(selfHarm ? ['self_harm_expression'] : []),
      ...(schoolHarm ? ['school_safety_signal'] : []),
      ...(distress ? ['distress_expression'] : []),
      ...(corroboration || concern ? ['context_supports_check'] : []),
      ...(immediate ? ['possible_immediate_danger'] : []),
    ],
  };
}
