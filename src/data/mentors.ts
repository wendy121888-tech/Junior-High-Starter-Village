import miliAvatar from '../assets/mentors/mili.jpg';
import qingAvatar from '../assets/mentors/qing.jpg';
import zheAvatar from '../assets/mentors/zhe.jpg';

export type MentorId = 'qing' | 'zhe' | 'mili';
export type MentorSceneId = 'sunlit-classroom' | 'school-library' | 'school-lounge';

export interface MentorProfile {
  id: MentorId;
  name: string;
  role: string;
  scene: MentorSceneId;
  specialty: string;
  introduction: string;
  voiceStyle: string;
  pitch: number;
  rate: number;
  avatarIdleUrl?: string;
  avatarTalkingUrl?: string;
}

export const MENTORS: Record<MentorId, MentorProfile> = {
  qing: {
    id: 'qing',
    name: '小晴',
    role: '暖心學姐・社團小太陽',
    scene: 'sunlit-classroom',
    specialty: '情緒樹洞與溫柔鼓勵',
    introduction: '先好好聽你說，再一起找到讓心情鬆一點的小步驟。',
    voiceStyle: '溫柔、肯定，會先接住心情再陪你想下一步。',
    pitch: 1.15,
    rate: 1,
    avatarIdleUrl: qingAvatar,
  },
  zhe: {
    id: 'zhe',
    name: '阿哲',
    role: '學霸學長・運動系理化小救星',
    scene: 'school-library',
    specialty: '段考複習與拆解難題',
    introduction: '運動完也能冷靜拆解難題，陪你一步步找到解法。',
    voiceStyle: '冷靜、有條理，以清楚的小步驟引導思考。',
    pitch: 0.92,
    rate: 1.02,
    avatarIdleUrl: zheAvatar,
  },
  mili: {
    id: 'mili',
    name: '米粒',
    role: 'Chill 學姐・時間管理王',
    scene: 'school-lounge',
    specialty: '治癒拖延與熬夜焦慮',
    introduction: '不用一次變超人，先用輕鬆的小方法找回自己的節奏。',
    voiceStyle: '輕快、幽默，像朋友一樣陪你整理時間與心情。',
    pitch: 1.08,
    rate: 1.08,
    avatarIdleUrl: miliAvatar,
  },
};

export const MENTOR_LIST = [MENTORS.qing, MENTORS.zhe, MENTORS.mili];

export const DEFAULT_MENTOR_ID: MentorId = 'qing';
