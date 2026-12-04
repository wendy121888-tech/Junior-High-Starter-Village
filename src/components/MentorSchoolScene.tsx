import React from 'react';
import { MentorSceneId } from '../data/mentors';

interface MentorSchoolSceneProps {
  scene: MentorSceneId;
}

const MentorSchoolScene: React.FC<MentorSchoolSceneProps> = ({ scene }) => {
  const isLibrary = scene === 'school-library';
  const isLounge = scene === 'school-lounge';

  return (
  <svg
    viewBox="0 0 1440 810"
    preserveAspectRatio="xMidYMid slice"
    className="pointer-events-none absolute inset-0 h-full w-full"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="classroom-wall" x1="0" x2="0.9" y1="0" y2="1">
        <stop offset="0%" stopColor={isLibrary ? '#F3EFE8' : isLounge ? '#FFF8EA' : '#FFFDF8'} />
        <stop offset="64%" stopColor={isLibrary ? '#DED8CC' : '#F4EBDD'} />
        <stop offset="100%" stopColor="#E8DCCB" />
      </linearGradient>
      <linearGradient id="school-window-sky" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor={isLibrary ? '#8FA4B7' : '#B8D7E2'} />
        <stop offset="62%" stopColor={isLibrary ? '#D0CBB5' : '#E4E6D2'} />
        <stop offset="100%" stopColor={isLibrary ? '#A6A987' : '#C5D2A9'} />
      </linearGradient>
      <linearGradient id="classroom-floor" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor="#C8A985" />
        <stop offset="100%" stopColor="#A77E5D" />
      </linearGradient>
      <linearGradient id="chalkboard" x1="0" x2="0.9" y1="0" y2="1">
        <stop offset="0%" stopColor="#315A4E" />
        <stop offset="100%" stopColor="#24483F" />
      </linearGradient>
      <linearGradient id="window-glare" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
        <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.04" />
        <stop offset="100%" stopColor="#E6A145" stopOpacity="0.14" />
      </linearGradient>
      <radialGradient id="sunlight">
        <stop offset="0%" stopColor="#FFF7D8" stopOpacity="0.78" />
        <stop offset="100%" stopColor="#F6D99A" stopOpacity="0" />
      </radialGradient>
      <filter id="scene-soft-shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="10" />
      </filter>
      <filter id="scene-soften">
        <feGaussianBlur stdDeviation="2.5" />
      </filter>
      <filter id="blur">
        <feGaussianBlur stdDeviation="3.5" />
      </filter>
    </defs>

    <rect width="1440" height="810" fill="url(#classroom-wall)" />
    <path d="M0 654H1440V810H0Z" fill="url(#classroom-floor)" />
    <path d="M0 651H1440" stroke="#9D7B5D" strokeOpacity="0.34" strokeWidth="7" />

    <ellipse cx="474" cy="342" rx="420" ry="316" fill="url(#sunlight)" />
    <path d="M489 289L1090 555H313Z" fill="#FFF6DA" opacity="0.16" />
    <path d="M510 256L1152 518H453Z" fill="#FFF6DA" opacity="0.1" />

    <g>
      <rect x="58" y="76" width="510" height="484" rx="12" fill="#9A7657" opacity="0.2" filter="url(#scene-soft-shadow)" />
      <rect x="52" y="62" width="500" height="480" rx="8" fill="#E9DFD1" />
      <rect x="70" y="80" width="464" height="444" rx="3" fill="url(#school-window-sky)" />
      <circle cx="432" cy="158" r="44" fill="#FFF1C7" opacity="0.68" filter="url(#scene-soften)" />

      <path d="M70 357Q156 268 250 345T434 334T534 354V524H70Z" fill="#A8B88C" />
      <path d="M70 410Q175 336 273 405T452 392T534 414V524H70Z" fill="#7D9B71" />
      <path d="M70 466Q165 416 254 456T429 449T534 462V524H70Z" fill="#6F8D67" />

      <g opacity="0.84" filter="url(#blur)">
        <rect x="154" y="230" width="188" height="186" fill="#D6C7AB" />
        <path d="M141 235L248 183L358 235Z" fill="#9A7F65" />
        <rect x="174" y="257" width="38" height="47" fill="#A9C3C7" />
        <rect x="231" y="257" width="38" height="47" fill="#A9C3C7" />
        <rect x="288" y="257" width="33" height="47" fill="#A9C3C7" />
        <rect x="227" y="338" width="44" height="78" fill="#8A725D" />
        <path d="M154 315H342" stroke="#B6A58B" strokeWidth="6" />
      </g>

      <g fill="#577B5C" filter="url(#blur)">
        <circle cx="111" cy="342" r="48" />
        <circle cx="137" cy="315" r="44" />
        <circle cx="378" cy="344" r="50" />
        <circle cx="411" cy="319" r="43" />
        <circle cx="480" cy="359" r="58" />
      </g>
      <g fill="#78956B" opacity="0.9">
        <circle cx="95" cy="329" r="25" />
        <circle cx="161" cy="326" r="26" />
        <circle cx="366" cy="329" r="25" />
        <circle cx="430" cy="324" r="28" />
        <circle cx="491" cy="341" r="31" />
      </g>
      <rect x="70" y="80" width="464" height="444" fill="url(#window-glare)" />

      <rect x="70" y="80" width="464" height="444" rx="3" fill="none" stroke="#FDFBF7" strokeWidth="15" />
      <path d="M300 80V524M70 302H534" stroke="#FDFBF7" strokeWidth="12" />
      <path d="M305 84V520M76 308H528" stroke="#C9B89F" strokeOpacity="0.38" strokeWidth="2" />
    </g>

    {isLibrary ? (
      <g>
        <rect x="906" y="82" width="454" height="420" rx="12" fill="#795F49" opacity="0.22" filter="url(#scene-soft-shadow)" />
        <rect x="906" y="82" width="454" height="420" rx="12" fill="#927251" />
        <rect x="924" y="100" width="418" height="384" rx="5" fill="#614C3A" />
        <path d="M936 219H1330M936 341H1330" stroke="#C1A37D" strokeWidth="12" />
        <g filter="url(#blur)">
          <rect x="946" y="118" width="34" height="91" rx="3" fill="#B9674F" />
          <rect x="987" y="127" width="26" height="82" rx="3" fill="#D6B87D" />
          <rect x="1019" y="112" width="39" height="97" rx="3" fill="#617C6A" />
          <rect x="1064" y="124" width="29" height="85" rx="3" fill="#BD8863" />
          <rect x="1100" y="116" width="40" height="93" rx="3" fill="#476A66" />
          <rect x="1147" y="130" width="34" height="79" rx="3" fill="#D0B276" />
          <rect x="1188" y="111" width="29" height="98" rx="3" fill="#A85F53" />
          <rect x="1224" y="122" width="43" height="87" rx="3" fill="#6C7D69" />
          <rect x="1275" y="115" width="38" height="94" rx="3" fill="#D2AA77" />
          <rect x="953" y="239" width="31" height="92" rx="3" fill="#6A7E6C" />
          <rect x="991" y="251" width="42" height="80" rx="3" fill="#D5B980" />
          <rect x="1041" y="234" width="28" height="97" rx="3" fill="#A7604F" />
          <rect x="1077" y="246" width="43" height="85" rx="3" fill="#536E70" />
          <rect x="1128" y="238" width="33" height="93" rx="3" fill="#C9936C" />
          <rect x="1168" y="252" width="41" height="79" rx="3" fill="#718569" />
          <rect x="1217" y="237" width="30" height="94" rx="3" fill="#C4A56F" />
          <rect x="1255" y="246" width="59" height="85" rx="3" fill="#A96155" />
        </g>
        <rect x="1063" y="486" width="146" height="16" rx="7" fill="#D8C6AE" />
        <path d="M1247 123V80Q1247 58 1269 58Q1291 58 1291 80V127" fill="none" stroke="#E6A145" strokeWidth="7" />
        <path d="M1232 127Q1269 110 1306 127L1297 139H1241Z" fill="#E6A145" />
        <ellipse cx="1269" cy="145" rx="56" ry="38" fill="url(#sunlight)" />
      </g>
    ) : isLounge ? (
      <g>
        <rect x="906" y="91" width="454" height="402" rx="12" fill="#9A7657" opacity="0.2" filter="url(#scene-soft-shadow)" />
        <rect x="906" y="82" width="454" height="400" rx="12" fill="#E8D8C0" />
        <rect x="925" y="101" width="416" height="362" rx="6" fill="#F6EBDD" />
        <path d="M948 124Q1010 67 1072 124T1196 124T1320 124" fill="none" stroke="#9E7256" strokeWidth="3" />
        <g fill="#E6A145">
          <circle cx="956" cy="117" r="7" /><circle cx="1007" cy="95" r="7" />
          <circle cx="1067" cy="113" r="7" /><circle cx="1128" cy="96" r="7" />
          <circle cx="1190" cy="113" r="7" /><circle cx="1252" cy="94" r="7" />
          <circle cx="1312" cy="115" r="7" />
        </g>
        <rect x="955" y="157" width="356" height="181" rx="7" fill="#D4B89A" />
        <rect x="970" y="173" width="326" height="150" rx="4" fill="#FDF8EE" />
        <path d="M988 201H1138M988 226H1250M988 251H1180" stroke="#B19A7D" strokeWidth="5" strokeLinecap="round" />
        <rect x="1171" y="188" width="99" height="108" rx="6" fill="#E9D3B7" />
        <path d="M1191 272Q1220 223 1252 272" fill="none" stroke="#6F9B83" strokeWidth="10" strokeLinecap="round" />
        <circle cx="1221" cy="216" r="18" fill="#E6A145" />
        <path d="M938 452H1328" stroke="#B89B7C" strokeWidth="10" strokeLinecap="round" />
        <path d="M1277 447Q1292 408 1308 447Z" fill="#799978" />
        <rect x="1290" y="445" width="18" height="17" rx="3" fill="#B67E5F" />
      </g>
    ) : (
      <g>
        <rect x="916" y="92" width="452" height="382" rx="14" fill="#8A6D54" opacity="0.22" filter="url(#scene-soft-shadow)" />
        <rect x="906" y="82" width="454" height="378" rx="12" fill="#A77D57" />
        <rect x="924" y="100" width="418" height="342" rx="6" fill="url(#chalkboard)" />
        <path d="M954 136H1310" stroke="#E9E4D7" strokeOpacity="0.34" strokeWidth="3" />
        <path d="M965 170Q1012 158 1052 170M966 205H1114M966 240Q1003 231 1045 240" fill="none" stroke="#F6F1E2" strokeOpacity="0.44" strokeWidth="4" strokeLinecap="round" />
        <path d="M1149 171L1182 205L1212 171M1160 218H1268" fill="none" stroke="#E6A145" strokeOpacity="0.6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M950 442H1314" stroke="#D8C6AE" strokeWidth="12" strokeLinecap="round" />
        <rect x="1067" y="442" width="130" height="15" rx="6" fill="#E6D9C6" />
      </g>
    )}

    <g opacity="0.88">
      <rect x="1257" y="492" width="126" height="147" rx="8" fill="#A77D57" />
      <path d="M1268 537H1372M1268 587H1372" stroke="#E8DCCB" strokeWidth="8" />
      <rect x="1275" y="504" width="27" height="29" rx="3" fill="#D97736" />
      <rect x="1308" y="512" width="21" height="21" rx="3" fill="#E6A145" />
      <rect x="1335" y="499" width="29" height="34" rx="3" fill="#6F9B83" />
      <rect x="1279" y="551" width="22" height="31" rx="3" fill="#6F9B83" />
      <rect x="1307" y="548" width="30" height="34" rx="3" fill="#D97736" />
      <rect x="1343" y="555" width="24" height="27" rx="3" fill="#E6A145" />
      <rect x="1304" y="594" width="40" height="38" rx="20" fill="#799978" />
      <path d="M1313 620Q1324 607 1336 620L1344 638H1305Z" fill="#5D7F63" />
    </g>

    <path d="M0 664Q242 630 478 657T960 658T1440 640V810H0Z" fill="#A98563" opacity="0.2" />
    <path d="M0 710H1440M0 756H1440" stroke="#F0E2D0" strokeOpacity="0.16" strokeWidth="3" />
    <path d="M0 690L350 810M560 660L760 810M1130 650L1020 810" stroke="#75543E" strokeOpacity="0.12" strokeWidth="4" />
  </svg>
  );
};

export default MentorSchoolScene;
