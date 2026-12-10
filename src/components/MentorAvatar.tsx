import React from 'react';
import { MENTORS, MentorId } from '../data/mentors';

export type MentorAnimationState = 'idle' | 'listening' | 'thinking' | 'speaking';
export type MentorEmotion = 'encourage' | 'comfort';

interface MentorAvatarProps {
  mentorId: MentorId;
  state: MentorAnimationState;
  emotion?: MentorEmotion;
}

const MentorAvatar: React.FC<MentorAvatarProps> = ({
  mentorId,
  state,
  emotion = 'encourage',
}) => {
  const isQing = mentorId === 'qing';
  const isZhe = mentorId === 'zhe';
  const isMili = mentorId === 'mili';
  const profile = MENTORS[mentorId];
  const photoUrl =
    state === 'speaking'
      ? profile.avatarTalkingUrl ?? profile.avatarIdleUrl
      : profile.avatarIdleUrl;
  const skin = isZhe ? '#EFC7A5' : '#F4CEB5';
  const hair = isZhe ? '#25272A' : isMili ? '#49372F' : '#51372F';
  const hairHighlight = isZhe ? '#7C6256' : isMili ? '#846651' : '#9A6A51';
  const shirt = isZhe ? '#263E5D' : isMili ? '#B9AA8F' : '#D8C8B2';
  const outline = isZhe ? '#37404B' : '#694F4A';
  const hairFill = `url(#hair-${mentorId})`;
  const skinFill = `url(#skin-${mentorId})`;

  return (
    <div
      className={`mentor-avatar mentor-artstyle-webtoon mentor-avatar-${state} mentor-avatar-${mentorId}`}
      data-avatar="scholar"
      data-state={state}
      data-mode={state}
      data-emotion={emotion}
      aria-hidden="true"
    >
      {photoUrl ? (
        <img className="mentor-avatar-photo" src={photoUrl} alt="" />
      ) : (
        <svg viewBox="0 0 320 380" className="h-full w-full">
          <defs>
          <linearGradient id={`hair-${mentorId}`} x1="0" x2="0.8" y1="0" y2="1">
            <stop offset="0%" stopColor={hairHighlight} />
            <stop offset="46%" stopColor={hair} />
            <stop offset="100%" stopColor="#292523" />
          </linearGradient>
          <linearGradient id={`skin-${mentorId}`} x1="0" x2="1" y1="0" y2="0.9">
            <stop offset="0%" stopColor="#FBE3CF" />
            <stop offset="68%" stopColor={skin} />
            <stop offset="100%" stopColor="#E9BDA5" />
          </linearGradient>
          <radialGradient id={`cheek-${mentorId}`}>
            <stop offset="0%" stopColor="#E98F83" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#E98F83" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`iris-${mentorId}`} cx="35%" cy="28%">
            <stop offset="0%" stopColor="#7E5744" />
            <stop offset="55%" stopColor="#49372F" />
            <stop offset="100%" stopColor="#211F20" />
          </radialGradient>
          <linearGradient id={`jacket-${mentorId}`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor={isZhe ? '#4C806B' : '#F0E5D5'} />
            <stop offset="100%" stopColor={isZhe ? '#20463D' : '#BAAA91'} />
          </linearGradient>
          <linearGradient id={`shirt-${mentorId}`} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor={shirt} />
            <stop offset="100%" stopColor={isZhe ? '#182C47' : isMili ? '#827760' : '#BDA98E'} />
          </linearGradient>
            <filter id={`face-blur-${mentorId}`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
          </defs>

        <ellipse cx="160" cy="354" rx="100" ry="15" fill="#6B574A" opacity="0.12" />

        {isQing && (
          <>
            <path d="M92 101 C71 104 68 138 88 150 C103 152 108 126 105 109Z" fill={hairFill} stroke={outline} strokeWidth="1.5" />
            <circle cx="87" cy="143" r="13" fill="#D97736" />
          </>
        )}
        {isMili && <circle cx="204" cy="220" r="27" fill={hairFill} />}

        {isMili && (
          <>
            <path d="M86 100 Q160 30 234 100 L225 214 Q160 267 95 214Z" fill={hairFill} stroke={outline} strokeWidth="1.8" />
            <path d="M91 125 Q160 76 229 125 L224 215 Q160 258 96 215Z" fill={skinFill} stroke="#B77D6C" strokeOpacity="0.62" strokeWidth="1.4" />
            <path d="M89 127 Q96 75 142 75 Q164 100 210 81 Q231 103 230 133 Q205 113 190 100 Q155 126 100 125Z" fill={hairFill} stroke={outline} strokeWidth="1.4" />
          </>
        )}
        {!isMili && (
          <>
            <path d="M83 129 C76 68 112 42 160 42 C211 42 244 77 237 138 L224 211 Q160 253 96 211Z" fill={hairFill} stroke={outline} strokeWidth="1.8" />
            <path d="M100 121 Q160 63 220 121 L218 208 Q160 248 102 208Z" fill={skinFill} stroke="#B77D6C" strokeOpacity="0.62" strokeWidth="1.4" />
            {isQing ? (
              <>
                <path d="M102 91Q78 116 85 194Q88 225 102 243L117 228L109 157Z" fill={hairFill} stroke={outline} strokeWidth="1.3" />
                <path d="M216 91Q244 121 235 198Q232 226 217 244L203 228L212 155Z" fill={hairFill} stroke={outline} strokeWidth="1.3" />
                <path d="M101 104 Q144 47 219 82 Q197 91 188 110 Q150 97 111 127Z" fill={hairFill} stroke={outline} strokeWidth="1.3" />
                <path d="M204 84Q247 87 240 133L229 154Q222 128 204 117Z" fill={hairFill} stroke={outline} strokeWidth="1.3" />
              </>
            ) : isZhe ? (
              <>
                <path d="M88 116Q83 77 110 53Q132 32 158 42Q177 25 203 44Q232 63 236 105Q220 91 203 91Q184 91 171 81Q154 98 133 101Q117 103 109 124Z" fill={hairFill} stroke={outline} strokeWidth="1.5" />
                <path d="M108 68Q145 43 181 52M112 79Q153 52 199 62M119 89Q156 66 207 72" fill="none" stroke={hairHighlight} strokeOpacity="0.76" strokeWidth="3" strokeLinecap="round" />
                <path d="M176 46Q186 39 197 43" fill="none" stroke="#D6BDA5" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
              </>
            ) : (
              <path d="M89 112Q93 63 142 45Q184 30 219 66Q231 80 234 99Q213 81 197 84Q175 69 151 78Q127 82 111 117Z" fill={hairFill} stroke={outline} strokeWidth="1.5" />
            )}
          </>
        )}

        <path d="M129 201L128 232Q160 255 192 232L191 201Z" fill={skinFill} stroke="#B77D6C" strokeOpacity="0.55" strokeWidth="1.2" />
        <path d="M43 380Q49 283 108 241L160 260L211 241Q271 282 277 380Z" fill={`url(#jacket-${mentorId})`} stroke={outline} strokeWidth="2" />
        <path d="M126 238L160 268L194 238L185 380H135Z" fill="#FFFDF8" stroke="#B8AA9A" strokeOpacity="0.6" strokeWidth="1.2" />
        <path d="M143 268L160 284L177 268L170 380H150Z" fill={isZhe ? '#2E6F5E' : '#D8C8B2'} opacity="0.72" />
        <path d="M75 310Q92 267 119 247M245 310Q228 267 201 247" fill="none" stroke="#FFFFFF" strokeOpacity="0.38" strokeWidth="6" strokeLinecap="round" />
        <path d="M105 250L131 238L160 267L189 238L215 250" fill="none" stroke={isZhe ? '#718096' : '#A99980'} strokeOpacity="0.64" strokeWidth="3" />
        <path d="M112 295V362M208 295V362" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="2" />
        {isZhe && (
          <g className="mentor-sport-details">
            <path d="M82 287Q97 258 115 251M238 287Q223 258 205 251" fill="none" stroke="#E8DFD1" strokeWidth="4" />
            <path d="M88 293Q101 269 116 262M232 293Q219 269 204 262" fill="none" stroke="#D97736" strokeWidth="2.5" />
            <path d="M159 270V371" stroke="#FDF8EE" strokeOpacity="0.72" strokeWidth="2" />
            <rect x="94" y="286" width="31" height="37" rx="7" fill="#FDF8EE" stroke="#D8C6AE" strokeWidth="2" />
            <text x="109.5" y="311" textAnchor="middle" fill="#2E6F5E" fontSize="14" fontWeight="800" fontFamily="Arial, sans-serif">07</text>
            <path d="M52 341Q79 348 101 342M268 341Q241 348 219 342" fill="none" stroke="#E8DFD1" strokeWidth="5" />
            <path d="M52 350Q79 357 101 351M268 350Q241 357 219 351" fill="none" stroke="#D97736" strokeWidth="2.5" />
          </g>
        )}

        <g className={`mentor-eyes mentor-eyes-${mentorId}`}>
          <ellipse cx="135" cy="152" rx="13" ry="9.5" fill="#FFFDF8" stroke={outline} strokeWidth="1.4" />
          <ellipse cx="185" cy="152" rx="13" ry="9.5" fill="#FFFDF8" stroke={outline} strokeWidth="1.4" />
          <ellipse cx="136" cy="152" rx="7.3" ry="8" fill={`url(#iris-${mentorId})`} />
          <ellipse cx="186" cy="152" rx="7.3" ry="8" fill={`url(#iris-${mentorId})`} />
          <ellipse cx="137" cy="153" rx="4" ry="5.3" fill="#211F20" />
          <ellipse cx="187" cy="153" rx="4" ry="5.3" fill="#211F20" />
          <circle cx="139" cy="149" r="2.7" fill="#FFFFFF" />
          <circle cx="189" cy="149" r="2.7" fill="#FFFFFF" />
          <circle cx="133" cy="156" r="1.3" fill="#FFFFFF" opacity="0.9" />
          <circle cx="183" cy="156" r="1.3" fill="#FFFFFF" opacity="0.9" />
          <path d="M121 148Q134 137 148 145M172 145Q186 137 199 148" fill="none" stroke={outline} strokeWidth="3.2" strokeLinecap="round" />
          <path className="mentor-eyelid" d="M122 150Q135 139 148 150V155Q135 160 122 155Z" fill={skinFill} />
          <path className="mentor-eyelid mentor-eyelid-right" d="M172 150Q185 139 198 150V155Q185 160 172 155Z" fill={skinFill} />
        </g>
        <path className={state === 'speaking' ? 'mentor-brows-speaking' : ''} d="M116 136Q134 128 149 136M171 136Q187 128 204 136" fill="none" stroke={outline} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M160 157Q154 166 160 169" fill="none" stroke="#C88973" strokeOpacity="0.72" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M155 158Q159 150 163 158" fill="none" stroke="#FFF1E3" strokeOpacity="0.9" strokeWidth="2" strokeLinecap="round" />
        <ellipse className="mentor-cheek" cx="119" cy="171" rx="18" ry="11" fill={`url(#cheek-${mentorId})`} filter={`url(#face-blur-${mentorId})`} />
        <ellipse className="mentor-cheek" cx="201" cy="171" rx="18" ry="11" fill={`url(#cheek-${mentorId})`} filter={`url(#face-blur-${mentorId})`} />
        <path d="M113 119Q134 95 159 88M180 94Q198 98 207 112M120 105Q137 89 151 86" fill="none" stroke={hairHighlight} strokeOpacity="0.64" strokeWidth="3.5" strokeLinecap="round" />
        {state === 'speaking' ? (
          <ellipse
            className="mentor-speaking-mouth"
            cx="160"
            cy="184"
            rx="8"
            ry="3"
            fill="#8E4841"
            stroke="#A9584D"
            strokeWidth="2.5"
          />
        ) : (
          <path d="M142 180Q160 197 178 180" fill="none" stroke="#A9584D" strokeWidth="2.7" strokeLinecap="round" />
        )}

        {isZhe && (
          <>
            <g fill="none" stroke="#A7AAA6" strokeWidth="2.5">
              <rect x="117" y="139" width="35" height="27" rx="10" />
              <rect x="168" y="139" width="35" height="27" rx="10" />
              <path d="M152 148Q160 144 168 148" />
              <path d="M120 142L143 142" stroke="#FFFFFF" strokeOpacity="0.72" strokeWidth="1.7" />
              <path d="M171 142L194 142" stroke="#FFFFFF" strokeOpacity="0.72" strokeWidth="1.7" />
            </g>
            <g className="mentor-cute-detail">
              <path d="M226 283L238 288V299Q238 307 226 313Q214 307 214 299V288Z" fill="#FDF8EE" stroke="#E6A145" strokeWidth="2" />
              <path d="M226 290L228 296H234L229 300L231 306L226 302L221 306L223 300L218 296H224Z" fill="#D97736" />
            </g>
          </>
        )}
        {isQing && (
          <>
            <path d="M100 130 Q104 111 112 104" fill="none" stroke="#F0B7A8" strokeWidth="4" strokeLinecap="round" />
            <circle cx="103" cy="181" r="4" fill="#E6A145" />
            <circle cx="217" cy="181" r="4" fill="#E6A145" />
            <g className="mentor-cute-detail">
              <circle cx="218" cy="99" r="8" fill="#D97736" />
              <circle cx="210" cy="94" r="5" fill="#F0B8A0" />
              <circle cx="226" cy="94" r="5" fill="#F0B8A0" />
              <circle cx="214" cy="104" r="5" fill="#F0B8A0" />
              <circle cx="222" cy="104" r="5" fill="#F0B8A0" />
              <circle cx="218" cy="99" r="3" fill="#E6A145" />
            </g>
          </>
        )}
        {isMili && (
          <>
            <g className="mentor-cute-detail">
              <path d="M111 104L115 95L121 102L130 101L125 109L128 117L119 114L112 119L112 110L105 105Z" fill="#E6A145" stroke="#FFF8EE" strokeWidth="2" />
              <circle cx="117" cy="106" r="2" fill="#FFFDF8" />
            </g>
            <path d="M111 215Q113 267 160 271Q207 267 209 215" fill="none" stroke="#374B52" strokeWidth="8" strokeLinecap="round" />
            <rect x="101" y="229" width="20" height="34" rx="9" fill="#D7D1C4" stroke="#59676A" strokeWidth="3" />
            <rect x="199" y="229" width="20" height="34" rx="9" fill="#D7D1C4" stroke="#59676A" strokeWidth="3" />
            <circle cx="111" cy="239" r="3" fill="#FFFFFF" opacity="0.8" />
            <circle cx="209" cy="239" r="3" fill="#FFFFFF" opacity="0.8" />
            <path d="M105 286Q119 268 135 263M215 286Q201 268 185 263" fill="none" stroke="#8D806A" strokeOpacity="0.72" strokeWidth="3" />
            <path d="M117 245Q119 278 160 283Q201 278 203 245" fill="none" stroke="#E8DFD1" strokeWidth="2" />
          </>
        )}
        </svg>
      )}
      {state === 'listening' && (
        <div className="mentor-soundwaves">
          <span />
          <span />
          <span />
        </div>
      )}
    </div>
  );
};

export default MentorAvatar;
